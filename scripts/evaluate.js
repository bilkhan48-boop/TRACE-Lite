'use strict';

// In the default scenario the labels describe the simulated events, not engine outputs.
// E01–E29 model a chain, loop, split, collection, burst, structuring and paired card abuse.
// E30–E32 are ordinary payments before a large unauthorized transfer E33.
// E34–E36 are a slow chain. E37–E39 are three legitimate purchases of equal value.
// E40–E52 cover payroll, a reimbursement and unrelated ordinary payments.
// These are regression cases, not a statistically independent estimate of field performance.
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../src/csv.js');
const { analyze } = require('../src/engine.js');

function parseLabels(text) {
  const lines = text
    .replace(/^\uFEFF/, '')
    .trim()
    .split(/\r\n?|\n/);
  const cells = (line) => line.split(',').map((x) => x.trim().replace(/^"([^"]*)"$/, '$1'));
  if (cells(lines.shift()).join(',') !== 'transaction_id,label') {
    throw new Error('Заголовок файла разметки должен быть transaction_id,label');
  }
  const labels = new Map();
  lines.forEach((line, i) => {
    const row = cells(line);
    const [id, label] = row;
    if (row.length !== 2 || !/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$/.test(id) || !/^[01]$/.test(label)) {
      throw new Error(`Строка ${i + 2} разметки. Нужны ID операции и метка 0 или 1 через запятую.`);
    }
    if (labels.has(id)) throw new Error(`Повтор ID ${id} в разметке.`);
    labels.set(id, Number(label));
  });
  return labels;
}

function evaluate(rows, labels) {
  if (labels.size !== rows.length || rows.some((tx) => !labels.has(tx.transaction_id))) {
    throw new Error('Наборы ID в CSV операций и разметке должны полностью совпадать.');
  }
  const matrix = { TP: [], FP: [], FN: [], TN: [] };
  for (const tx of analyze(rows).transactions) {
    const actual = labels.get(tx.transaction_id) === 1;
    const flagged = tx.score >= 70;
    const key = flagged ? (actual ? 'TP' : 'FP') : actual ? 'FN' : 'TN';
    matrix[key].push(tx.transaction_id);
  }
  const { TP, FP, FN } = matrix;
  const precision = TP.length + FP.length ? TP.length / (TP.length + FP.length) : null;
  const recall = TP.length + FN.length ? TP.length / (TP.length + FN.length) : null;
  return { matrix, precision, recall };
}

function main(args) {
  if (args.length !== 0 && args.length !== 2) {
    throw new Error('Запуск — node scripts/evaluate.js [операции.csv разметка.csv]');
  }
  const fixture = (filename) => path.join(__dirname, '../tests/fixtures', filename);
  const [data, truth] = args.length ? args : [fixture('synthetic.csv'), fixture('synthetic-labels.csv')];
  const rows = parse(fs.readFileSync(data, 'utf8'));
  const labels = parseLabels(fs.readFileSync(truth, 'utf8'));
  const { matrix, precision, recall } = evaluate(rows, labels);
  const { TP, FP, FN, TN } = matrix;
  const pct = (value) =>
    value === null ? 'нет знаменателя' : (value * 100).toFixed(2).replace('.', ',') + '%';
  console.log(
    args.length
      ? 'Проверка по переданной разметке.'
      : 'Учебная разметка сценариев TRACE Lite. Метрики не относятся к скрытой разметке жюри.',
  );
  console.log(`Операций — ${rows.length}. Порог проверки — 70 включительно.`);
  console.log(`TP = ${TP.length}, FP = ${FP.length}, FN = ${FN.length}, TN = ${TN.length}`);
  console.log(`Precision = ${pct(precision)}, recall = ${pct(recall)}`);
  console.log('Ложные тревоги — ' + (FP.join(', ') || 'нет'));
  console.log('Пропуски — ' + (FN.join(', ') || 'нет'));
  if (!args.length) {
    console.log(
      'E34–E36 — медленная цепочка с паузами по три часа. E37–E39 — три обычные покупки по одинаковой цене.',
    );
  }
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
module.exports = { parseLabels, evaluate };
