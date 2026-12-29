/* Optional analyses never mutate the submitted scores. */
(function (host) {
  const engine =
    typeof module !== "undefined" ? require("./engine.js") : host.TraceEngine;
  function simulate({ amount, count, minutes, fee }) {
    if (
      !Number.isFinite(amount) ||
      amount < 100 ||
      amount > 1e10 ||
      !Number.isInteger(count) ||
      count < 1 ||
      count > 7 ||
      !Number.isInteger(minutes) ||
      minutes < 1 ||
      minutes > 360 ||
      !Number.isFinite(fee) ||
      fee < 0 ||
      fee > 50
    )
      throw Error("Проверьте диапазоны параметров");
    const rows = [];
    let cents = Math.round(amount * 100);
    for (let i = 0; i <= count; i++) {
      rows.push({
        transaction_id: "SIM" + (i + 1),
        timestamp: new Date(Date.UTC(2026, 10, 1, 10, minutes * i))
          .toISOString()
          .slice(0, 19)
          .replace("T", " "),
        sender_account: "LAB0" + i,
        receiver_account: "LAB0" + (i + 1),
        amount: cents / 100,
        channel: "mobile",
        city: "Актобе",
        sender_account_age_days: i ? 12 : 540,
      });
      cents = Math.round(cents * (1 - fee / 100));
    }
    return engine.analyze(rows);
  }
  // Deterministic isolation forest, random feature and uniform split per internal node.
  function forest(txs, trees = 80) {
    const list = [...txs].sort(
        (a, b) => a.time - b.time || a.id.localeCompare(b.id),
      ),
      n = list.length;
    if (n < 2) return list.map((t) => ({ t, score: 0 }));
    const received = new Map(),
      previous = new Map(),
      sends = new Map(),
      pop = new Map();
    for (const t of list) {
      sends.set(t.from, (sends.get(t.from) || 0) + 1);
      pop.set(t.to, (pop.get(t.to) || 0) + 1);
    }
    const rows = list.map((t) => {
      const last = previous.get(t.from),
        input = received.get(t.from);
      const x = [
        Math.log1p(t.amount),
        Math.log1p(t.sender_account_age_days),
        Math.cos((t.hour * Math.PI) / 12),
        Math.log1p(sends.get(t.from)),
        Math.log1p(pop.get(t.to)),
        last
          ? Math.log1p(Math.min(1440, (t.time - last.time) / 60000))
          : Math.log(1441),
        last && last.city !== t.city ? 1 : 0,
        input && t.time - input.time <= 3600000
          ? Math.min(t.amount / input.amount, 2)
          : 0,
      ];
      previous.set(t.from, t);
      received.set(t.to, t);
      return x;
    });
    let state = 57931;
    const rnd = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    };
    const size = Math.min(128, n),
      height = Math.ceil(Math.log2(size));
    const c = [0, 0];
    for (let i = 2; i <= size; i++) c.push(c.at(-1) + 2 / i);
    function grow(points, h) {
      if (points.length > 1 && h < height) {
        const cols = rows[0].map((_, i) => i);
        while (cols.length) {
          const col = cols.splice(Math.floor(rnd() * cols.length), 1)[0];
          let min = Infinity,
            max = -Infinity;
          for (const x of points) {
            min = Math.min(x[col], min);
            max = Math.max(x[col], max);
          }
          if (max === min) continue;
          const split = min + rnd() * (max - min),
            l = [],
            r = [];
          for (const x of points) (x[col] <= split ? l : r).push(x);
          if (!l.length || !r.length) continue;
          return { col, split, a: grow(l, h + 1), b: grow(r, h + 1) };
        }
      }
      return { path: h + c[points.length] };
    }
    const depths = new Float64Array(n),
      pool = rows.slice();
    for (let k = 0; k < trees; k++) {
      for (let i = 0; i < size; i++) {
        let j = i + Math.floor(rnd() * (n - i));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      const root = grow(pool.slice(0, size), 0);
      rows.forEach((x, i) => {
        let cur = root;
        while (cur.path === undefined)
          cur = x[cur.col] <= cur.split ? cur.a : cur.b;
        depths[i] += cur.path;
      });
    }
    return list
      .map((t, i) => ({
        t,
        score: Math.round(100 * 2 ** (-depths[i] / trees / c[size])),
      }))
      .sort((a, b) => b.score - a.score || b.t.score - a.t.score);
  }
  const cryptoSample = `wallet,amount,timestamp
WALLET-01,658000,2026-11-28 21:14:00
WALLET-02,562000,2026-11-18 21:00:00
WALLET-01,405000,2026-11-21 12:50:00
WALLET-03,93000,2026-11-01 19:00:00
`;
  function wallets(text, sorted) {
    const lines = text
      .replace(/^\uFEFF/, "")
      .trim()
      .split(/\r?\n/)
      .filter((x) => x.trim());
    const delim = lines[0]?.includes(";") ? ";" : ",";
    const fields = (s) =>
      s.split(delim).map((x) => x.trim().replace(/^"([^"]*)"$/, "$1"));
    const header = fields(lines.shift() || "").map((s) => s.toLowerCase());
    if (
      lines.length < 1 ||
      lines.length > 10000 ||
      header.length !== 3 ||
      !["wallet", "amount", "timestamp"].every((x) => header.includes(x))
    )
      throw Error(
        "Ожидается от 1 до 10 000 строк с колонками wallet, amount, timestamp.",
      );
    const payments = lines
      .map((line, i) => {
        const cells = fields(line),
          wallet = cells[header.indexOf("wallet")],
          v = cells[header.indexOf("amount")],
          ts = cells[header.indexOf("timestamp")],
          time = Date.parse(ts?.replace(" ", "T") + "Z");
        if (
          cells.length !== 3 ||
          !/^[A-Za-z0-9_][\w.-]{1,99}$/.test(wallet || "") ||
          !/^\d+([.]\d{1,2})?$/.test(v || "") ||
          !(+v > 0 && +v <= 1e13) ||
          !Number.isFinite(time) ||
          new Date(time).toISOString().slice(0, 19).replace("T", " ") !== ts
        )
          throw Error("Ошибка в строке " + (i + 2));
        return { wallet, amount: +v, time, ts };
      })
      .sort((a, b) => a.time - b.time);
    const hits = [];
    let left = 0;
    for (const pay of payments) {
      while (left < sorted.length && sorted[left].time < pay.time - 3600000)
        left++;
      let best = null,
        alternatives = 0;
      for (let j = left; j < sorted.length && sorted[j].time <= pay.time; j++) {
        const t = sorted[j],
          gap = (pay.time - t.time) / 60000,
          diff = 1 - pay.amount / t.amount;
        if (diff < 0 || diff > 0.050000001) continue;
        const distance = gap / 60 + diff / 0.05;
        alternatives++;
        if (!best || distance < best.distance)
          best = { t, pay, gap, diff, distance };
      }
      if (best) hits.push({ ...best, alternatives });
    }
    return { payments, hits };
  }
  const api = { simulate, forest, wallets, cryptoSample };
  if (typeof module !== "undefined") module.exports = api;
  else host.Analytics = api;
})(globalThis);
