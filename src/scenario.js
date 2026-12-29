// Isolated examples. Only transaction rows are passed into the statement engine.
(function (host) {
  const engine =
    typeof module !== "undefined" ? require("./engine") : host.TraceEngine;
  const checks = [
    [
      "rush",
      /срочн[а-яё]*|немедленно|прямо сейчас|в течение \d+ минут|тез арада|дереу|шұғыл|urgently|immediately|right now|within \d+ minutes/iu,
    ],
    [
      "secret",
      /(?:пришл|скаж|назов|отправ|введ|переда|продикту|подели|сообщ)[а-яё]*[^.!?\n]{0,48}(?:код|парол|пин|cvv|cvc)|(?:кодты|құпиясөзді)[^.!?\n]{0,20}(?:жібер|айтыңыз|беріңіз)|(?:share|send|reply with|tell|enter)[^.!?\n]{0,42}(?:code|otp|password|pin\b|cvv)/iu,
    ],
    [
      "safe",
      /безопасн[а-яё]*\s+(?:сч[её]т|карт)|резервн[а-яё]* сч[её]т|қауіпсіз шот|safe account|secure account/iu,
    ],
    [
      "transfer",
      /переведи(?:те)?|перешлите|оплатите|аударыңыз|ақша жібер|transfer money|send (?:money|funds)|pay now/iu,
    ],
    [
      "link",
      /(?:https?:\/\/|www\.|[a-z\d-]+\.(?:kz|ru|com|net|org|xyz|link|test|example)\b)[^\s<]*/iu,
    ],
    [
      "threat",
      /заблокир[а-яё]*|блокировк[а-яё]*|бұғаттал[а-яәіғңүұқөһ]*|suspend(?:ed)?|account.{0,12}blocked/iu,
    ],
  ];
  function inspect(text) {
    if (typeof text !== "string" || text.length > 2000) throw Error("length");
    const input = text
      .normalize("NFKC")
      .replace(/[\u200b-\u200d\ufeff]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    const hits = [];
    for (const [key, regex] of checks) {
      const m = regex.exec(input);
      if (!m) continue;
      if (
        key === "secret" &&
        /(?:\bdo not|\bnever|не|никому не)\s*$/iu.test(input.slice(0, m.index))
      )
        continue;
      hits.push(key);
    }
    return hits;
  }
  function shift(row, minutes) {
    return new Date(row.time + minutes * 60000)
      .toISOString()
      .slice(0, 19)
      .replace("T", " ");
  }
  function compare(rows, id, { amount, minutes, to }) {
    const original = rows.find((x) => x.id === id);
    if (
      !original ||
      !Number.isFinite(amount) ||
      amount <= 0 ||
      amount > 1e12 ||
      !Number.isInteger(minutes) ||
      Math.abs(minutes) > 1440 ||
      !rows.some((x) => x.from === to || x.to === to)
    )
      throw Error("input");
    const changed = rows.map((t) =>
      t.id !== id
        ? t
        : {
            ...t,
            amount,
            receiver_account: to,
            timestamp: shift(original, minutes),
          },
    );
    const result = engine.analyze(changed);
    return {
      original,
      updated: result.transactions.find((x) => x.id === id),
      chains: result.chains.filter((c) => c.tx.some((x) => x.id === id)).length,
    };
  }
  function preset(kind) {
    const raw = {
      split: [
        [0, 1, 900000, 0],
        [1, 2, 268000, 11],
        [1, 3, 295000, 17],
        [1, 4, 310000, 24],
        [4, 5, 300700, 41],
        [2, 5, 260000, 43],
        [3, 5, 286200, 47],
      ],
      line: [
        [0, 1, 200000, 0],
        [1, 2, 190000, 13],
        [2, 3, 182000, 23],
        [3, 4, 177000, 34],
      ],
      loop: [
        [0, 1, 140000, 0],
        [1, 2, 138000, 10],
        [2, 0, 134000, 18],
      ],
      custom: [[0, 1, 100000, 0]],
    }[kind];
    return raw.map(([from, to, amount, minute]) => ({
      from,
      to,
      amount,
      minute,
    }));
  }
  function build(list) {
    if (!list.length || list.length > 10) throw Error("count");
    const rows = list.map(({ from, to, amount, minute }, i) => {
      if (
        ![from, to].every((v) => Number.isInteger(v) && v >= 0 && v <= 7) ||
        from === to ||
        !Number.isInteger(amount) ||
        amount < 1 ||
        amount > 1e9 ||
        !Number.isInteger(minute) ||
        minute < 0 ||
        minute > 1440
      )
        throw Error(String(i + 1));
      return {
        transaction_id: "LAB" + String(i + 1).padStart(2, "0"),
        sender_account: "NODE" + from,
        receiver_account: "NODE" + to,
        amount,
        timestamp: shift({ time: Date.UTC(2026, 10, 1, 10) }, minute),
        channel: "mobile",
        city: "Актобе",
        sender_account_age_days: from ? 21 : 600,
      };
    });
    return engine.analyze(rows);
  }
  function prefix(rows, n) {
    if (!Number.isInteger(n) || n < 1 || n > rows.length) throw Error("range");
    return engine.analyze(rows.slice(0, n));
  }
  const api = { inspect, compare, preset, build, prefix };
  if (typeof module !== "undefined") module.exports = api;
  else host.Scenario = api;
})(globalThis);
