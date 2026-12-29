'use strict';

const fs = require('node:fs');
const path = require('node:path');
const TraceCSV = require('../src/csv.js');
const { analyze } = require('../src/engine.js');

const root = path.resolve(__dirname, '..');
const text = fs.readFileSync(path.join(root, 'data', 'transactions.csv'), 'utf8');
const rows = TraceCSV.parse(text);
const { transactions } = analyze(rows);
const csv = TraceCSV.results(transactions);
const ids = new Set(transactions.map((tx) => tx.transaction_id));

if (ids.size !== rows.length || rows.some((row) => !ids.has(row.transaction_id))) {
  throw new Error('Состав операций изменился при расчёте риска. Файлы не обновлены.');
}

const demo = 'window.TRACE_DEMO = ' + JSON.stringify(text) + ';\n';
fs.writeFileSync(path.join(root, 'results.csv'), csv, 'utf8');
fs.writeFileSync(path.join(root, 'data', 'demo.js'), demo, 'utf8');
console.log(
  `Обновлены results.csv и data/demo.js. Операций — ${rows.length}, высокий риск — ${transactions.filter((t) => t.score >= 70).length}.`,
);

const fixture = (file) => fs.readFileSync(path.join(root, 'tests/fixtures', file), 'utf8');
const examples = { data: fixture('synthetic.csv'), labels: fixture('synthetic-labels.csv') };
fs.writeFileSync(
  path.join(root, 'data/examples.js'),
  'window.TRACE_EXAMPLES = ' + JSON.stringify(examples) + ';\n',
  'utf8',
);
