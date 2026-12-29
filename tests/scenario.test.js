const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const S = require("../src/scenario"),
  csv = require("../src/csv"),
  engine = require("../src/engine");
const D = engine.analyze(
  csv.parse(
    fs.readFileSync(path.join(__dirname, "../data/transactions.csv"), "utf8"),
  ),
);
test("SMS. Давление, просьба перевести, запрос кода и внешняя ссылка", () => {
  assert.deepEqual(
    S.inspect(
      "Срочно переведите деньги на безопасный счёт, иначе карту заблокируют.",
    ),
    ["rush", "safe", "transfer", "threat"],
  );
  assert.deepEqual(S.inspect("https://pay.example — введите код из SMS"), [
    "secret",
    "link",
  ]);
  assert.deepEqual(S.inspect("Встреча завтра в 15:00"), []);
  assert.deepEqual(S.inspect("Никому не сообщайте код"), []);
  assert.deepEqual(S.inspect("Never share your password"), []);
  assert.deepEqual(S.inspect("Дереу ақшаны қауіпсіз шотқа аударыңыз"), [
    "rush",
    "safe",
    "transfer",
  ]);
  assert.throws(() => S.inspect("x".repeat(2001)));
});
test("Альтернативный сценарий использует движок, не изменяя оригинал", () => {
  const initial = JSON.stringify(D.sorted);
  const base = { amount: 900000, minutes: 0, to: "ACC0223" };
  const original = S.compare(D.sorted, "T000803", base);
  assert.equal(original.updated.score, 99);
  assert.equal(original.chains, 1);
  const change = S.compare(D.sorted, "T000803", { ...base, minutes: 180 });
  assert.equal(change.chains, 0);
  assert.equal(change.updated.score, 81);
  assert.equal(
    S.compare(D.sorted, "T000803", { ...base, amount: 4000, to: "ACC0145" })
      .updated.to,
    "ACC0145",
  );
  assert.throws(() => S.compare(D.sorted, "T000803", { ...base, amount: 0 }));
  assert.equal(JSON.stringify(D.sorted), initial);
});
test("Лента. Полный маршрут появляется после последней ветви", () => {
  const earlier = S.prefix(D.sorted, 809),
    later = S.prefix(D.sorted, 810);
  const route = (r) =>
    r.chains.find((c) => c.tx[0].id === "T000803" && c.kind === "split");
  assert.equal(route(earlier), undefined);
  assert.equal(route(later).tx.length, 7);
  assert.equal(route(later).exit, 846900);
  assert.throws(() => S.prefix(D.sorted, 1001));
});
test("Конструктор обнаруживает три типа маршрута и пересчитывает изменение", () => {
  for (const [key, kind] of [
    ["line", "chain"],
    ["split", "split"],
    ["loop", "cycle"],
  ]) {
    const rows = S.preset(key),
      r = S.build(rows);
    assert.equal(r.chains[0].kind, kind);
    assert.equal(r.sorted.length, rows.length);
  }
  const r = S.preset("split");
  r.pop();
  assert.equal(
    S.build(r).chains.some((c) => c.kind === "split"),
    false,
  );
  assert.equal(S.build(S.preset("custom")).chains.length, 0);
});
test("Ошибки сценария не попадают в CSV", () => {
  const one = S.preset("custom")[0];
  for (const change of [
    { to: one.from },
    { amount: 0 },
    { from: 10 },
    { minute: -1 },
    { amount: null },
  ])
    assert.throws(() => S.build([{ ...one, ...change }]));
  assert.throws(() => S.build([]));
  assert.throws(() => S.build(Array(11).fill(one)));
});
