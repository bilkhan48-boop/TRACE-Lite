// Simulation only. Decisions use the incoming request and its past, never the retrospective scores.
(function (root) {
  const phones =
    typeof module !== "undefined"
      ? require("../assets/phone.js")
      : root.libphonenumber;
  const demo = {
    T000803: { region: "GB", issued: 3, linked: 1, swap: null },
    T000633: { region: "GB", issued: 720, linked: 360, swap: null },
    T000921: { region: "KZ", issued: 900, linked: 214, swap: 4 },
  };
  function regionOf(value) {
    const text = value.trim();
    if (!text) return "";
    if (!/^\+[\d ()-]{6,28}$/.test(text)) throw Error("phone");
    const n = phones.parsePhoneNumberFromString(text, { extract: false });
    if (!n || !n.isValid() || !n.country) throw Error("phone");
    return n.country;
  }
  function validate(profile) {
    const { region, issued, linked, swap } = profile;
    if (region && !phones.getCountries().includes(region))
      throw Error("region");
    for (const v of [issued, linked, swap]) {
      if (v !== null && (!Number.isInteger(v) || v < 0 || v > 999999))
        throw Error("date");
    }
    if (
      issued !== null &&
      ((linked !== null && linked > issued) ||
        (swap !== null && swap > 24 * (issued + 1) - 1))
    )
      throw Error("order");
    return { ...profile };
  }
  function profile(region = "", issued = "", linked = "", swap = "") {
    const number = (s) =>
      s === "" ? null : /^\d{1,6}$/.test(s) ? Number(s) : NaN;
    return validate({
      region,
      issued: number(issued),
      linked: number(linked),
      swap: number(swap),
    });
  }
  const header =
    "transaction_id,region,number_age_days,linked_days,sim_swap_hours";
  const example =
    header +
    "\n" +
    Object.entries(demo)
      .map(([id, c]) => [id, c.region, c.issued, c.linked, c.swap].join(","))
      .join("\n") +
    "\n";
  function parse(text, tx) {
    const lines = text
      .replace(/^\uFEFF/, "")
      .trim()
      .split(/\r?\n/);
    if (lines.shift() !== header || !lines.length || lines.length > 10000)
      throw Error("csv");
    const records = new Map();
    for (const [i, line] of lines.entries()) {
      const [id, ...cols] = line.split(",").map((s) => s.trim());
      if (!tx.has(id) || records.has(id) || cols.length !== 4)
        throw Error("csv " + (i + 2));
      try {
        records.set(id, profile(...cols));
      } catch (e) {
        throw Error(e.message + " " + (i + 2));
      }
    }
    return records;
  }
  function assess(t, rows, context) {
    const c = validate(context);
    const history = rows.filter((x) => x.time < t.time && x.from === t.from);
    const prior = history.filter((x) => x.to === t.to).length;
    const amounts = history.map((x) => x.amount).sort((a, b) => a - b);
    const n = amounts.length;
    const baseline =
      n >= 2 ? (amounts[(n - 1) >> 1] + amounts[n >> 1]) / 2 : null;
    const ratio = baseline ? t.amount / baseline : null;
    const large = ratio !== null && ratio >= 5 && t.amount >= 50000;
    const fresh = c.issued !== null && c.issued < 7;
    const link = c.linked !== null && c.linked < 3;
    const swap = c.swap !== null && c.swap < 48;
    // Related phone events count as one family. Country/region is never a trigger.
    const contact = fresh || link || swap;
    const newPayee = prior === 0 && n > 0;
    const elevated = (contact && (large || newPayee)) || (large && newPayee);
    const action = elevated
      ? "review"
      : contact || large
        ? "confirm"
        : "standard";
    return {
      action,
      prior,
      n,
      baseline,
      ratio,
      large,
      fresh,
      link,
      swap,
      newPayee,
    };
  }
  const api = {
    assess,
    parse,
    profile,
    regionOf,
    example,
    demo,
    code: (region) => "+" + phones.getCountryCallingCode(region),
  };
  if (typeof module !== "undefined") module.exports = api;
  else root.BankRules = api;
})(globalThis);
