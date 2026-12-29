'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const csv = require('../src/csv.js');
const { analyze, level, names } = require('../src/engine.js');
const { evaluate, parseLabels } = require('../scripts/evaluate.js');

const read = (file) => fs.readFileSync(path.resolve(__dirname, '..', file), 'utf8');
const demo = csv.parse(read('data/transactions.csv'));
const study = csv.parse(read('tests/fixtures/synthetic.csv'));
const labels = parseLabels(read('tests/fixtures/synthetic-labels.csv'));
const report = analyze(demo);
const ids = (list) => list.map((tx) => tx.id);
const high = (tx) => tx.score >= 70;
const byId = (list, id) => list.find((t) => t.id === id);
const cents = (list) => list.reduce((sum, t) => sum + Math.round(t.amount * 100), 0);
const example = (start, end) => study.slice(start - 1, end).map((tx) => ({ ...tx }));

function transfer(index, from, to, amount, minute, overrides = {}) {
  return {
    transaction_id: 'TEST-' + index,
    sender_account: from,
    receiver_account: to,
    timestamp: new Date(Date.UTC(2025, 4, 18, 12, minute)).toISOString().slice(0, 19).replace('T', ' '),
    amount,
    sender_account_age_days: 520,
    channel: 'mobile',
    city: 'Кокшетау',
    ...overrides,
  };
}

test('Границы 40 и 70 включают новый уровень', () => {
  assert.deepEqual([0, 39, 40, 69, 70, 100].map(level), ['low', 'low', 'medium', 'medium', 'high', 'high']);
});

test('Репозиторий, встроенное демо и браузерный API воспроизводят results.csv', () => {
  const context = { window: {}, TextEncoder };
  for (const file of ['data/demo.js', 'src/csv.js', 'src/engine.js'])
    vm.runInNewContext(read(file), context);
  const browserCSV = context.TraceCSV;
  const browser = context.TraceEngine.analyze(browserCSV.parse(context.window.TRACE_DEMO));
  const official = read('results.csv').replace(/\r\n/g, '\n');
  assert.equal(official.trimEnd().split('\n').length, 1001);
  assert.equal(official.split('\n')[0], 'transaction_id,risk_score');
  assert.equal(csv.results(report.transactions), official);
  assert.equal(browserCSV.results(browser.transactions), official);
  assert.deepEqual(
    ids(report.transactions),
    demo.map((tx) => tx.transaction_id),
  );
  assert.equal(report.total, 52570190);
});

test('Контроль изменений правил на демо. Эти количества не являются разметкой жюри', () => {
  const counts = {};
  for (const tx of report.transactions) counts[tx.kind] = (counts[tx.kind] || 0) + 1;
  assert.deepEqual(counts, {
    split: 7,
    chain: 22,
    cycle: 7,
    funnel: 24,
    limit: 16,
    burst: 15,
    travel: 8,
    spike: 7,
    batch: 48,
    hub: 3,
    transit: 2,
    amount: 11,
    night: 15,
    young: 38,
    normal: 777,
  });
  assert.equal(report.transactions.filter(high).length, 106);
  assert.equal(report.accounts.length, 205);
  assert.equal(report.accounts.filter(high).length, 72);
  assert.equal(report.groups.length, 10);
  assert.equal(report.chains.length, 8);
  const split = report.chains.find((c) => c.kind === 'split');
  assert.deepEqual(ids(split.tx), [
    'T000803',
    'T000804',
    'T000805',
    'T000806',
    'T000808',
    'T000809',
    'T000810',
  ]);
  assert.equal(split.entry, 900000);
  assert.equal(split.exit, 846900);
});

test('Оценки, причины, связи, суммы и приоритет каждого счёта проходят независимую сверку', () => {
  for (const data of [report, analyze(study)]) {
    const { transactions, accounts } = data;
    assert.equal(Math.round(data.total * 100), cents(transactions));
    for (const item of [...transactions, ...accounts]) {
      assert.ok(Number.isInteger(item.score) && item.score >= 0 && item.score <= 100, item.id);
      assert.equal(item.level, level(item.score));
      assert.ok(item.reasons.length >= 1 && item.reasons.length <= 3);
      for (const reason of item.reasons) {
        assert.ok(reason.trim());
        assert.doesNotMatch(reason, /undefined|NaN|Infinity|\[object Object\]/);
      }
    }
    for (const tx of transactions) assert.ok(names[tx.kind]);
    for (const account of accounts) {
      const sent = transactions.filter((t) => t.from === account.id);
      const received = transactions.filter((t) => t.to === account.id);
      const all = [...new Set([...sent, ...received])];
      assert.deepEqual(ids(account.list).sort(), ids(all).sort());
      assert.equal(Math.round(account.income * 100), cents(received));
      assert.equal(Math.round(account.expense * 100), cents(sent));
      assert.equal(account.high, all.filter(high).length);
      const weight = (t) => (t.from === account.id ? t.score : Math.round(0.65 * t.score));
      const best = Math.max(...all.map(weight));
      const bonus = Math.min(12, Math.max(0, account.high - 1) * 4);
      assert.equal(weight(byId(all, account.ref)), best);
      assert.equal(account.score, Math.min(100, best + bonus));
      assert.ok(account.reasons[0].includes(account.ref));
    }
  }
});

test('Компоненты связности покрывают все и только операции высокого риска без дубликатов', () => {
  for (const data of [report, analyze(study)]) {
    const visited = new Set();
    assert.deepEqual(
      ids(data.groups.flatMap((g) => g.tx)).sort(),
      ids(data.transactions.filter(high)).sort(),
    );
    for (const group of data.groups) {
      const reachable = new Set([group.ids[0]]);
      for (const id of reachable) {
        assert.ok(!visited.has(id));
        visited.add(id);
        for (const t of group.tx) {
          if (t.from === id) reachable.add(t.to);
          if (t.to === id) reachable.add(t.from);
        }
      }
      assert.deepEqual([...reachable].sort(), [...group.ids].sort());
      assert.equal(Math.round(group.total * 100), cents(group.tx));
    }
  }
});

test('Порядок входных строк не меняет баллы, причины, пути и группы. Исходные записи не изменяются', () => {
  const reversed = Object.freeze(
    demo
      .slice()
      .reverse()
      .map((tx) => Object.freeze({ ...tx })),
  );
  const other = analyze(reversed);
  assert.deepEqual(
    ids(other.transactions),
    reversed.map((t) => t.transaction_id),
  );
  for (const key of ['sorted', 'accounts', 'chains', 'groups']) assert.deepEqual(other[key], report[key]);
});

test('Новые счета, даты и суммы воспроизводят каждый тип сетевой аномалии', () => {
  const { transactions, chains } = analyze(study);
  const blocks = [
    [1, 4, 'chain'],
    [5, 7, 'cycle'],
    [8, 14, 'split'],
    [15, 20, 'funnel'],
    [21, 24, 'burst'],
    [25, 27, 'limit'],
    [28, 29, 'travel'],
    [33, 33, 'spike'],
    [40, 47, 'batch'],
    [48, 49, 'transit'],
    [50, 50, 'night'],
    [51, 51, 'young'],
    [52, 52, 'normal'],
  ];
  for (const [start, end, kind] of blocks) {
    for (const tx of transactions.slice(start - 1, end)) assert.equal(tx.kind, kind, tx.id);
  }
  assert.equal(chains.length, 3);
  const split = chains.find((c) => c.kind === 'split');
  assert.equal(split.entry, 136000);
  assert.equal(split.exit, 128000);
  for (const { kind, tx } of chains) {
    for (let i = 1; i < tx.length; i++) {
      assert.ok(tx[i].time > tx[i - 1].time);
      if (kind !== 'split') assert.equal(tx[i].from, tx[i - 1].to);
    }
    if (kind === 'cycle') assert.equal(tx[0].from, tx.at(-1).to);
  }
});

test('Два перевода, неверный порядок или превышение окна не образуют быструю цепочку', () => {
  const chain = [
    transfer(1, 'A', 'B', 55000, 0),
    transfer(2, 'B', 'C', 52000, 60),
    transfer(3, 'C', 'D', 50000, 120),
  ];
  assert.ok(analyze(chain).transactions.every(high));
  for (const minute of [0, 61, 121]) {
    const changed = [chain[0], transfer(2, 'B', 'C', 52000, minute), chain[2]];
    assert.equal(analyze(changed).chains.length, 0);
    assert.ok(!analyze(changed).transactions.some(high));
  }
  assert.ok(!analyze(chain.slice(0, 2)).transactions.some(high));
});

test('Для сбора и вывода нужны разные отправители. Для разделения нужен общий получатель', () => {
  const funnel = example(15, 20);
  funnel[1].sender_account = funnel[0].sender_account;
  assert.ok(!analyze(funnel).transactions.some(high));
  const branches = example(8, 14);
  branches.at(-1).receiver_account = 'ANOTHER';
  assert.ok(!analyze(branches).transactions.some(high));
  const loop = example(5, 7);
  loop.at(-1).receiver_account = 'ANOTHER';
  assert.equal(analyze(loop).chains.length, 0);
});

test('Смена города, возраст и канал по отдельности не дают высокий риск', () => {
  for (const override of [{ channel: 'mobile' }, { amount: 3500 }, { timestamp: '2026-09-10 18:46:00' }]) {
    const pair = example(28, 29);
    Object.assign(pair[1], override);
    assert.ok(!analyze(pair).transactions.some(high));
  }
  const night = example(21, 24);
  night[3].receiver_account = night[0].receiver_account;
  assert.ok(!analyze(night).transactions.some(high));
  const limit = example(25, 27);
  limit[1].amount = 100000;
  assert.ok(!analyze(limit).transactions.some(high));
});

test('Профиль получателя, знакомый адресат и массовая выплата снижают число ложных тревог', () => {
  const small = transfer(1, 'PERSON', 'SHOP', 4300, 0);
  const large = transfer(2, 'PERSON', 'HUB', 270000, 6);
  assert.equal(analyze([small, large]).transactions[1].kind, 'spike');
  const known = analyze([small, { ...large, receiver_account: 'SHOP' }]).transactions[1];
  assert.equal(known.kind, 'amount');
  assert.equal(known.level, 'medium');
  const payers = Array.from({ length: 11 }, (_, i) => transfer(i + 3, 'USER' + i, 'HUB', 3000, i));
  const popular = analyze([small, large, ...payers]).transactions[1];
  assert.equal(popular.kind, 'hub');
  assert.equal(popular.level, 'medium');
  const salary = example(40, 47);
  salary[2].amount = 2400000;
  assert.ok(analyze(salary).transactions.every((t) => t.kind === 'batch' && !high(t)));
});

test('Сценарная разметка показывает и пропуски, и ложные тревоги', () => {
  const { matrix, precision, recall } = evaluate(study.slice().reverse(), labels);
  assert.deepEqual(matrix.FN.sort(), ['E34', 'E35', 'E36']);
  assert.deepEqual(matrix.FP.sort(), ['E37', 'E38', 'E39']);
  assert.equal(matrix.TP.length, 30);
  assert.equal(matrix.TN.length, 16);
  assert.equal(precision, 30 / 33);
  assert.equal(recall, 30 / 33);
  const empty = evaluate(example(52, 52), new Map([['E52', 0]]));
  assert.equal(empty.precision, null);
  assert.equal(empty.recall, null);
  assert.throws(() => evaluate(study.slice(1), labels), /совпадать/);
  assert.throws(() => parseLabels('transaction_id,label\nE01,0\nE01,1'), /Повтор/);
  assert.throws(() => parseLabels('transaction_id,label\nE01,2'), /метка/);
});
