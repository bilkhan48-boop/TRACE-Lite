const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const B = require("../src/bank-rules"),
  csv = require("../src/csv"),
  engine = require("../src/engine");
const data = (name) =>
  fs.readFileSync(path.join(__dirname, "../data", name), "utf8");
const rows = engine.analyze(csv.parse(data("transactions.csv"))).sorted;
const map = new Map(rows.map((t) => [t.id, t]));
const check = (id, c = B.demo[id]) => B.assess(map.get(id), rows, c);
test("Проверка до платежа не использует будущие операции или итоговый риск", () => {
  const t = map.get("T000803"),
    r = check(t.id);
  assert.equal(r.baseline, 7740);
  assert.equal(r.n, 2);
  assert.equal(r.action, "review");
  assert.deepEqual(
    B.assess(
      { ...t, score: 0 },
      rows.filter((x) => x.time < t.time),
      B.demo[t.id],
    ),
    r,
  );
});
test("Иностранный код и местный код равнозначны", () => {
  for (const [id, c] of Object.entries(B.demo)) {
    assert.deepEqual(
      check(id, { ...c, region: "KZ" }),
      check(id, { ...c, region: "GB" }),
    );
  }
  assert.equal(check("T000633").action, "standard");
  assert.equal(check("T000921").action, "review");
});
test("Возраст номера, привязка и SIM объединяются, пустые значения не считаются нулями", () => {
  assert.equal(
    check("T000633", B.profile("GB", "0", "0", "0")).action,
    "confirm",
  );
  assert.equal(check("T000633", B.profile()).action, "standard");
  assert.equal(
    check("T000633", B.profile("", "7", "3", "48")).action,
    "standard",
  );
  assert.equal(
    check("T000633", B.profile("", "6", "3", "48")).action,
    "confirm",
  );
  assert.equal(
    check("T000633", B.profile("", "7", "2", "48")).action,
    "confirm",
  );
  assert.equal(
    check("T000633", B.profile("", "7", "3", "47")).action,
    "confirm",
  );
});
test("CSV с профилями отклоняет неверные значения и подмену операции", () => {
  assert.equal(data("profiles.csv").replace(/\r/g, ""), B.example);
  assert.deepEqual(Object.fromEntries(B.parse(B.example, map)), B.demo);
  for (const bad of ["xx,3,1,", "XX,3,1,", "GB,-1,1,", "GB,1,5,", "GB,1,0,80"])
    assert.throws(() => B.parse(B.example.replace("GB,3,1,", bad), map));
  for (const id of ["T000921", "notKnown"])
    assert.throws(() => B.parse(B.example.replace("T000803", id), map));
});
test("Локальная проверка возвращает только зону нумерации", () => {
  assert.equal(B.regionOf("+1 202 555 0123"), "US");
  assert.equal(B.regionOf("+44 20 7946 0123"), "GB");
  assert.equal(B.regionOf(""), "");
  assert.throws(() => B.regionOf("+7"));
  assert.throws(() => B.regionOf("fake"));
});
