/* Shared by the local web app and the Node.js results generator. */
(function () {
  'use strict';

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
  const maxRows = 10000;
  const maxBytes = 10 * 1024 * 1024;

  function fail(line, message) {
    throw new Error(`Строка ${line}. ${message}`);
  }

  function delimiterOf(text) {
    const header = text.match(/^[^\r\n]*\S[^\r\n]*/m)?.[0] || '';
    const counts = new Map([
      [',', 0],
      [';', 0],
      ['\t', 0],
      ['|', 0],
    ]);
    let quoted = false;
    for (const ch of header) {
      if (ch === '"') quoted = !quoted;
      if (!quoted && counts.has(ch)) counts.set(ch, counts.get(ch) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1])[0][0];
  }

  // Parse one record at a time. A physical newline inside quotes is part of the field.
  function readRows(text, onRow) {
    const delimiter = delimiterOf(text);
    let fieldsInRow = [],
      value = '',
      quoted = false,
      closed = false;
    let line = 1,
      start = 1;
    for (let i = 0; i <= text.length; i++) {
      const ch = text[i];
      if (i === text.length && quoted) fail(start, 'Не закрыта кавычка в поле CSV.');
      if (ch === '\n') line++;
      if (quoted) {
        if (ch !== '"') value += ch;
        else if (text[i + 1] === '"') {
          value += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else if (ch === delimiter || ch === '\n' || i === text.length) {
        if (fieldsInRow.length >= 128) fail(start, 'В CSV допускается до 128 колонок.');
        fieldsInRow.push(value.trim());
        if (ch !== delimiter) {
          if (fieldsInRow.length > 1 || fieldsInRow[0] || closed) onRow(fieldsInRow, start);
          fieldsInRow = [];
          start = line;
        }
        value = '';
        closed = false;
      } else if (closed) {
        if (ch !== ' ' && ch !== '\t') fail(start, 'После кавычки нужен разделитель или конец строки.');
      } else if (ch === '"') {
        if (value.trim()) fail(start, 'Кавычка внутри поля CSV должна быть удвоена.');
        quoted = true;
        value = '';
      } else {
        value += ch;
      }
      if (value.length > 4096) fail(start, 'Значение поля длиннее 4 096 символов.');
    }
  }

  function idOf(value, line, key) {
    if (
      typeof value !== 'string' ||
      !/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,63}$/.test(value) ||
      Object.prototype.hasOwnProperty.call(Object.prototype, value) ||
      value === 'prototype'
    ) {
      fail(
        line,
        `Проверьте ${key}. Нужен ID до 64 символов из латинских букв, цифр, точек, дефисов или подчёркиваний. Начните с буквы, цифры или подчёркивания.`,
      );
    }
    return value;
  }

  function timestampOf(value, line) {
    const msg = 'В timestamp укажите существующую дату и время в формате ГГГГ-ММ-ДД ЧЧ:ММ:СС.';
    if (!/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(value)) fail(line, msg);
    const iso = value.replace(' ', 'T') + (value.length === 16 ? ':00' : '');
    const date = new Date(iso + 'Z');
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 19) !== iso) fail(line, msg);
    return iso.replace('T', ' ');
  }

  function amountInCents(value, line) {
    if (!/^\d+([.,]\d{1,2})?$/.test(value)) {
      fail(
        line,
        'В amount нужна положительная сумма без разделителей тысяч, до двух знаков после запятой.',
      );
    }
    const [units, fraction = ''] = value.split(/[.,]/);
    const cents = Number(units + fraction.padEnd(2, '0'));
    if (!Number.isSafeInteger(cents) || cents <= 0)
      fail(line, 'Сумма amount слишком велика или не больше нуля.');
    return cents;
  }

  function parse(text) {
    if (typeof text !== 'string') throw new TypeError('Передайте содержимое CSV в виде текста.');
    if (text.length > maxBytes || new TextEncoder().encode(text).length > maxBytes) {
      throw new Error('Файл слишком большой. Размер CSV не должен превышать 10 МБ.');
    }
    if (/[\0\uFFFD]/.test(text))
      throw new Error('Не удалось прочитать текст. Сохраните CSV в кодировке UTF-8.');
    const transactions = [],
      ids = new Set();
    let header,
      indices,
      total = 0;
    readRows(text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'), (row, line) => {
      if (!header) {
        header = row.map((x) => x.toLowerCase());
        if (new Set(header).size !== header.length) fail(line, 'Названия колонок должны быть уникальными.');
        const missing = fields.filter((key) => !header.includes(key));
        if (missing.length) fail(line, `Не хватает колонок — ${missing.join(', ')}.`);
        if (header.includes('')) fail(line, 'В заголовке есть колонка без названия.');
        indices = fields.map((key) => header.indexOf(key));
        return;
      }
      if (transactions.length >= maxRows) fail(line, 'Допускается не более 10 000 операций.');
      if (row.length !== header.length) {
        fail(
          line,
          `Ожидалось ${header.length} колонок, получено ${row.length}. Проверьте разделители и кавычки.`,
        );
      }
      const tx = Object.fromEntries(fields.map((key, i) => [key, row[indices[i]]]));
      for (const key of fields) if (!tx[key]) fail(line, `Поле ${key} не заполнено.`);
      for (const key of ['transaction_id', 'sender_account', 'receiver_account']) idOf(tx[key], line, key);
      if (ids.has(tx.transaction_id)) fail(line, `Повторяется transaction_id ${tx.transaction_id}.`);
      ids.add(tx.transaction_id);
      tx.timestamp = timestampOf(tx.timestamp, line);
      const cents = amountInCents(tx.amount, line);
      total += cents;
      if (!Number.isSafeInteger(total)) fail(line, 'Общая сумма слишком велика для точного расчёта.');
      tx.amount = cents / 100;
      if (
        !/^\d+$/.test(tx.sender_account_age_days) ||
        !Number.isSafeInteger(Number(tx.sender_account_age_days))
      ) {
        fail(line, 'В sender_account_age_days нужно целое число дней от нуля.');
      }
      tx.sender_account_age_days = Number(tx.sender_account_age_days);
      if (!/^[\p{L}\p{N}][\p{L}\p{N} _.-]{0,39}$/u.test(tx.channel))
        fail(line, 'Недопустимое название канала в channel.');
      tx.channel = tx.channel.toLowerCase();
      if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .,()’'«»"\u2010-\u2015-]{0,99}$/u.test(tx.city)) {
        fail(line, 'Проверьте название города в city. Максимум 100 символов.');
      }
      transactions.push(tx);
    });
    if (!header) throw new Error('Файл пуст. Загрузите CSV с заголовком и операциями.');
    if (!transactions.length) throw new Error('В CSV есть заголовок, но нет операций.');
    return transactions;
  }

  function encodeCell(value) {
    let s = String(value ?? '');
    // Spreadsheet applications can execute even quoted text as a formula.
    if (typeof value === 'string' && /^(?:[\t\r\n]|[\s\u200B-\u200F]*[=+@\-＝＋＠－])/.test(s)) s = "'" + s;
    return /[",;\r\n\t]|^\s|\s$/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  function stringify(rows) {
    return rows.map((row) => row.map(encodeCell).join(',') + '\n').join('');
  }

  function results(transactions) {
    const rows = [['transaction_id', 'risk_score']];
    const ids = new Set();
    for (const tx of transactions) {
      const id = idOf(tx.transaction_id, rows.length + 1, 'transaction_id');
      if (ids.has(id)) fail(rows.length + 1, `Повторяется transaction_id ${id}.`);
      ids.add(id);
      if (!Number.isFinite(tx.score) || tx.score < 0 || tx.score > 100) {
        fail(rows.length + 1, `Оценка для ${id} должна быть числом от 0 до 100.`);
      }
      rows.push([id, tx.score]);
    }
    return stringify(rows);
  }

  const api = Object.freeze({ parse, stringify, results });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else globalThis.TraceCSV = api;
})();
