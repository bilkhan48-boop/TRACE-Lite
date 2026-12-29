'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const csv = require('../src/csv.js');

const fields = [
  'transaction_id',
  'timestamp',
  'sender_account',
  'receiver_account',
  'amount',
  'channel',
  'city',
  'sender_account_age_days',
];
const sample = ['T1', '2024-02-29 12:34:56', 'A.1', 'B-1', '10.05', 'card', 'Актобе', '0'];
const file = (row = sample, header = fields) => [header, row].map((a) => a.join(',')).join('\n');
const replace = (index, value) => sample.map((x, i) => (i === index ? value : x));

test('CSV организаторов загружается целиком, порядок и суммы сохранены', () => {
  const source = fs.readFileSync(path.join(__dirname, '../data/transactions.csv'), 'utf8');
  const rows = csv.parse(source);
  assert.equal(rows.length, 1000);
  assert.equal(rows[0].transaction_id, 'T000001');
  assert.equal(rows.at(-1).transaction_id, 'T001000');
  assert.equal(new Set(rows.flatMap((tx) => [tx.sender_account, tx.receiver_account])).size, 205);
  assert.equal(
    rows.reduce((sum, tx) => sum + tx.amount, 0),
    52570190,
  );
});

test('Один модуль предоставляет одинаковый API в браузере и Node.js', () => {
  const scope = { TextEncoder };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/csv.js'), 'utf8'), scope);
  assert.equal(JSON.stringify(scope.TraceCSV.parse(file())), JSON.stringify(csv.parse(file())));
});

test('BOM, CRLF, разделители, короткое время, десятичная запятая, лишняя колонка', () => {
  for (const sep of [',', ';', '\t', '|']) {
    const header = ['comment', ...fields].reverse().join(sep);
    const cells = [
      '"строка 1\r\nстрока 2"',
      'T1',
      '2024-02-29T06:05',
      '_A',
      'B',
      '"5,25"',
      'WEB',
      '"Город, ""Центр"""',
      '15',
    ];
    const rows = csv.parse('\uFEFF\r\n' + header + '\r\n' + cells.reverse().join(sep) + '\r\n\r\n');
    assert.deepEqual(rows, [
      {
        transaction_id: 'T1',
        timestamp: '2024-02-29 06:05:00',
        sender_account: '_A',
        receiver_account: 'B',
        amount: 5.25,
        channel: 'web',
        city: 'Город, "Центр"',
        sender_account_age_days: 15,
      },
    ]);
  }
});

test('Неоднозначные заголовки и повреждённые строки отклоняются', () => {
  assert.throws(() => csv.parse(' \n'), /пуст/);
  assert.throws(() => csv.parse(fields.join(',')), /нет операций/);
  assert.throws(() => csv.parse(file(sample, fields.slice(1))), /transaction_id/);
  assert.throws(() => csv.parse(file(sample, [...fields, 'AMOUNT'])), /уникальными/);
  assert.throws(() => csv.parse(file(sample.slice(0, -1))), /Строка 2/);
  assert.throws(() => csv.parse(file() + '\n' + sample.join(',')), /Строка 3.*Повторяется/);
  assert.throws(() => csv.parse(file(replace(6, '"Актобе'))), /кавычка/);
  assert.throws(() => csv.parse(file(replace(6, '"Актобе"abc'))), /кавычки/);
  assert.throws(() => csv.parse(file(replace(6, '\uFFFD'))), /UTF-8/);
});

test('Валидация значений до расчёта риска', () => {
  const examples = [
    [0, ['=SUM(A1)', '-1', '1 2', 'T'.repeat(65)]],
    [1, ['2025-02-29 04:00:00', '2024-01-01 24:00:00', '2024-10-02']],
    [2, ['__proto__', 'constructor', '<A>']],
    [3, ['A/1', 'A"B']],
    [4, ['-1', '0', '1.001', '1e9', 'Infinity', '7 000', 'NaN']],
    [5, ['<script>']],
    [6, ['<img onerror=x>', '=1+2']],
    [7, ['-1', '1e3', '0.5']],
  ];
  for (const [index, values] of examples) {
    for (const v of [...values, '']) assert.throws(() => csv.parse(file(replace(index, v))), /Строка 2/);
  }
});

test('Поддерживает 10 000 операций и отклоняет превышение лимитов', () => {
  const rows = Array.from({ length: 10000 }, (_, i) => replace(0, 'ID' + i).join(','));
  const valid = fields.join(',') + '\n' + rows.join('\n');
  assert.equal(csv.parse(valid).length, 10000);
  assert.throws(() => csv.parse(valid + '\n' + sample.join(',')), /10 000/);
  assert.throws(() => csv.parse('x'.repeat(10 * 1024 * 1024 + 1)), /10 МБ/);
});

test('Выгрузка жюри содержит две колонки и оценки без округления или смены порядка', () => {
  assert.equal(
    csv.results([
      { transaction_id: 'B', score: 100 },
      { transaction_id: 'A', score: 0 },
    ]),
    'transaction_id,risk_score\nB,100\nA,0\n',
  );
  for (const score of [-1, 101, NaN, '85', undefined]) {
    assert.throws(() => csv.results([{ transaction_id: 'A', score }]), /Оценка/);
  }
  assert.throws(() => csv.results([{ score: 85 }]), /transaction_id/);
});

test('Произвольный CSV экранирует текст, опасные формулы и кавычки', () => {
  assert.equal(csv.stringify([[1, 'a,b', 'c"d', 'e\nf', null]]), '1,"a,b","c""d","e\nf",\n');
  assert.equal(csv.stringify([['=1+1', ' +2', '-1', '@A1', -3]]), "'=1+1,' +2,'-1,'@A1,-3\n");
});
