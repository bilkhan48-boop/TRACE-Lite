const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const { simulate, forest, wallets, cryptoSample } = require("../src/analytics");
const { parse, results } = require("../src/csv"),
  { analyze } = require("../src/engine");
const demo = analyze(
  parse(
    fs.readFileSync(path.join(__dirname, "../data/transactions.csv"), "utf8"),
  ),
);
const base = { amount: 1000000, minutes: 10, count: 5, fee: 3 };
test("A simulation preserves cents and isolates slow chains", () => {
  const fast = simulate(base);
  assert.equal(fast.sorted.length, 6);
  assert.equal(fast.sorted.at(-1).amount, 858734.03);
  assert.equal(fast.chains.length, 1);
  assert.equal(simulate({ ...base, minutes: 180 }).chains.length, 0);
  assert.equal(simulate({ ...base, fee: 20 }).chains.length, 0);
  assert.throws(() => simulate({ ...base, amount: 0 }));
});
test("Forest is deterministic, bounded and independent of submitted scores", () => {
  const before = results(demo.transactions);
  const a = forest(demo.transactions),
    b = forest(
      [...demo.transactions].reverse().map((t) => ({ ...t, score: 0 })),
    );
  const byId = (x) => Object.fromEntries(x.map((r) => [r.t.id, r.score]));
  assert.deepEqual(byId(a), byId(b));
  assert.equal(a.length, 1000);
  assert.ok(a.every((r) => r.score >= 0 && r.score <= 100));
  assert.ok(a[0].score > a.at(-1).score);
  assert.equal(results(demo.transactions), before);
});
test("Wallet matching uses amount AND time, preserving ambiguous candidates", () => {
  const m = wallets(cryptoSample, demo.sorted);
  assert.equal(m.payments.length, 4);
  assert.deepEqual(
    m.hits.map((x) => x.t.id),
    ["T000558", "T000626", "T000924"],
  );
  const t = { time: Date.UTC(2026, 10, 18, 20, 30), amount: 580000 };
  assert.equal(wallets(cryptoSample, [t, t]).hits[0].alternatives, 2);
  assert.equal(
    wallets(cryptoSample, [{ ...t, time: t.time + 3600000 }]).hits.length,
    0,
  );
  assert.throws(() =>
    wallets("wallet,amount,timestamp\nw1,15,2026-02-31 12:00:00", []),
  );
  assert.throws(() => wallets("city,amount,timestamp\nA,1,time", []));
});
