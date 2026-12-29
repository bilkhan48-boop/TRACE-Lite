(() => {
  "use strict";
  const $ = (s) => document.querySelector(s),
    $$ = (s) => [...document.querySelectorAll(s)];
  const esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const num = (x) => x.toLocaleString("ru-RU", { maximumFractionDigits: 2 });
  const money = (x) => num(x) + " ₸";
  const day = (t) => t.timestamp.slice(0, 10).split("-").reverse().join(".");
  const hm = (t) => t.timestamp.slice(11, 16);
  const icon = (name, size = 18) =>
    `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRACE_ICONS[name] || ""}</svg>`;
  const btn = (a, i, l, c = "btn", value = "", extra = "") =>
    `<button type="button" class="${c}" data-act="${a}" data-val="${esc(value)}" ${extra}>${i ? icon(i) : ""}${l}</button>`;
  const control = (a, i, l, v = "", c = "iconbtn") =>
    btn(a, i, "", c, v, `aria-label="${esc(l)}" title="${esc(l)}"`);
  const riskNames = { high: "Высокий", medium: "Средний", low: "Низкий" };
  const names = TraceEngine.names;
  const marksIcon = {
    split: "git-fork",
    chain: "route",
    cycle: "repeat-2",
    funnel: "funnel",
    limit: "split",
    burst: "moon",
    travel: "map-pin",
    spike: "trending-up",
  };
  const nav = [
    ["home", "layout-dashboard", "Обзор"],
    ["bank", "landmark", "Банк"],
    ["tx", "arrow-right-left", "Операции"],
    ["acc", "users-round", "Счета"],
    ["graph", "network", "Граф связей"],
    ["lab", "boxes", "Лаборатория"],
  ];
  const titles = {
    bank: "Проверка перед переводом",
    lab: "Лаборатория",
    home: "Обзор рисков",
    tx: "Операции",
    acc: "Счета",
    graph: "Граф связей",
  };
  const dlg = $("#modal"),
    pageSize = 15;
  let data,
    tab,
    filename,
    txById,
    accById,
    high,
    routes,
    focusId,
    routeNo,
    mode,
    depth,
    marks,
    storageKey,
    net,
    timer,
    step,
    toastTimer;
  let filters,
    storageOK = true,
    loading = false;
  const defaultFilters = () => ({
    q: "",
    risk: "",
    kind: "",
    channel: "",
    order: "score",
    p: 0,
    saved: false,
    group: "",
  });
  const defaultRoot = (c) => c?.tx[0].to || data.accounts[0].id;
  const route = () => routes[routeNo];
  const chainOf = (id) =>
    routes.findIndex((c) => c.tx.some((t) => t.id === id));
  const groupOf = (id) => data.groups.findIndex((g) => g.ids.includes(id));
  const tag = (o) =>
    `<span class="risk ${o.level}" title="${riskNames[o.level]} риск"><i></i>${o.score}<span class="sr">, ${riskNames[o.level]} риск</span></span>`;
  const getRange = () => {
    const a = data.sorted[0],
      b = data.sorted.at(-1);
    const months = {
      ru: "янв фев мар апр май июн июл авг сен окт ноя дек",
      kk: "қаң ақп нау сәу мам мау шіл там қыр қаз қар жел",
      en: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec",
    };
    const ru = (t) =>
      Number(t.timestamp.slice(8, 10)) +
      " " +
      months[document.documentElement.lang].split(" ")[
        Number(t.timestamp.slice(5, 7)) - 1
      ] +
      " " +
      t.timestamp.slice(0, 4);
    return day(a) === day(b)
      ? ru(a)
      : a.timestamp.slice(0, 7) === b.timestamp.slice(0, 7)
        ? Number(day(a).slice(0, 2)) + "–" + ru(b)
        : ru(a) + " – " + ru(b);
  };
  function notify(text) {
    clearTimeout(toastTimer);
    $("#toast").textContent = text;
    $("#toast").hidden = false;
    toastTimer = setTimeout(() => ($("#toast").hidden = true), 3300);
  }
  function download(name, body, type = "text/csv;charset=utf-8") {
    const u = URL.createObjectURL(new Blob([body], { type })),
      a = document.createElement("a");
    a.href = u;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 30000);
    notify("Подготовлен файл " + name);
  }
  function load(text, label, initialTab = "home") {
    const result = TraceEngine.analyze(TraceCSV.parse(text));
    data = result;
    filename = label;
    tab = initialTab;
    filters = defaultFilters();
    routeNo = 0;
    depth = 1;
    txById = new Map(data.transactions.map((t) => [t.id, t]));
    accById = new Map(data.accounts.map((a) => [a.id, a]));
    high = data.transactions.filter((x) => x.score >= 70);
    routes = data.chains;
    storyRoute =
      text.trim().replace(/\r/g, "") === TRACE_DEMO.trim().replace(/\r/g, "")
        ? routes.findIndex(
            (r) => r.kind === "split" && r.tx[0].id === "T000803",
          )
        : -1;
    mode = routes.length ? "route" : "around";
    focusId = defaultRoot(route());
    // Scope local bookmarks to this statement, including its values and identifiers.
    let h = 5381;
    for (let i = 0; i < text.length; i++)
      h = (Math.imul(h, 33) ^ text.charCodeAt(i)) >>> 0;
    storageKey = "trace-lite:marks:" + h;
    try {
      marks = new Set(JSON.parse(localStorage.getItem(storageKey) || "[]"));
      storageOK = true;
    } catch {
      marks = new Set();
      storageOK = false;
    }
    Modes.setup({
      data,
      tx: txById,
      acc: accById,
      icon,
      btn,
      money,
      tag,
      esc,
      go,
      download,
      details,
      demo: storyRoute >= 0,
      route: routes[storyRoute],
      label: Locale.text,
      demoLoad(key) {
        load(TRACE_DEMO, "transactions.csv", key);
      },
      routeOpen() {
        routeNo = storyRoute;
        mode = "route";
        go("graph");
      },
    });
    Bank.setup(
      { tx: txById, data, btn, money, download, icon, popup },
      text.trim().replace(/\r/g, "") === TRACE_DEMO.trim().replace(/\r/g, ""),
    );
    Studio.setup({
      data,
      acc: accById,
      tx: txById,
      marks,
      storageKey,
      tag,
      esc,
      btn,
      icon,
      go,
      download,
      notify,
      money,
      label: Locale.text,
    });
    if (dlg.open) dlg.close();
    render();
    window.scrollTo(0, 0);
  }
  let storyRoute = -1;
  function showStory() {
    if (storyRoute < 0) return;
    stop();
    TraceStory.open({
      route: routes[storyRoute],
      rows: data.sorted,
      icon,
      goGraph(id) {
        routeNo = storyRoute;
        mode = "route";
        go("graph");
        if (id) details("transaction", id);
      },
      goBank(id) {
        Bank.choose(id);
        go("bank");
      },
    });
  }
  const storyButton = () =>
    storyRoute < 0
      ? ""
      : btn("story", "play", "Показать за 32 секунды", "btn primary");
  function header() {
    const [modeSwitch, workbar] = Modes.rail(tab, nav, btn);
    $("#head").innerHTML =
      `<div class="wrap navline"><button class="brand" data-act="nav" data-val="home">
      <img src="assets/trace.svg" width="37" height="37" alt="">TRACE <span>Lite</span></button>
      ${modeSwitch}
      <div class="actions">${Locale.buttons(icon)}${control("help", "circle-question-mark", "Как устроен анализ")}${btn("upload", "upload", "Загрузить CSV", "btn primary")}</div></div>${workbar}`;
    $("#foot").innerHTML =
      `<span>${icon("shield-check", 17)} Риск — повод для проверки. Решение принимает аналитик.</span>
      <span>${btn("quality", "chart-column", "Проверка качества", "link")} <b>·</b> ${icon("lock-keyhole", 14)} Локальная обработка <b>·</b> traficca</span>`;
  }
  function heading() {
    return `<div class="heading"><div><h1>${titles[tab]}</h1><div class="source">
      <span title="${esc(filename)}">${icon("file-spreadsheet", 15)}<span>${esc(filename)}</span></span>
      <b></b><span>${icon("calendar-days", 15)}${getRange()}</span>
      </div></div><div class="st-actions">${tab === "home" ? storyButton() : ""}${btn("results", "download", "Скачать results.csv", "btn export")}</div></div>`;
  }
  function spark(daily, key, color) {
    const raw = daily.map((bucket) =>
      key === 0
        ? bucket.length
        : key === 1
          ? new Set(bucket.flatMap((t) => [t.from, t.to])).size
          : key === 2
            ? bucket.reduce((s, t) => s + t.amount, 0)
            : bucket.filter((t) => t.score >= 70).length,
    );
    if (raw.length < 2) return "";
    const values = raw.map(
      (v, i) => 0.52 * v + 0.24 * (raw[i - 1] ?? v) + 0.24 * (raw[i + 1] ?? v),
    );
    const min = Math.min(...values),
      diff = Math.max(...values) - min || 1;
    const pts = values.map((v, i) => [
      (i * 110) / (values.length - 1),
      37 - ((v - min) / diff) * 32,
    ]);
    let d = "M" + pts[0].join(" ");
    for (let i = 1; i < pts.length; i++) {
      const [x, y] = pts[i],
        [x0, y0] = pts[i - 1],
        m = (x0 + x) / 2;
      d += ` C${m},${y0} ${m},${y} ${x},${y}`;
    }
    return `<svg class="spark" viewBox="0 0 112 51" aria-hidden="true"><defs><linearGradient id="fade${key}" x1="0" x2="0" y1="0" y2="1"><stop stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity=".01"/></linearGradient></defs><path d="${d} L110 51 H0Z" fill="url(#fade${key})"/><path d="${d}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/></svg>`;
  }
  function overviewStats() {
    const buckets = new Map();
    for (const t of data.sorted) {
      const d = day(t);
      if (!buckets.has(d)) buckets.set(d, []);
      buckets.get(d).push(t);
    }
    const days = [...buckets.values()];
    const daily =
      days.length <= 18
        ? days
        : Array.from({ length: 17 }, (_, i) =>
            days
              .slice(
                Math.floor((i * days.length) / 17),
                Math.floor(((i + 1) * days.length) / 17),
              )
              .flat(),
          );
    const n = data.transactions.length;
    const items = [
      ["arrow-right-left", "Всего операций", num(n), "#3268fd", "tx"],
      [
        "users-round",
        "Уникальных счетов",
        num(data.accounts.length),
        "#7955ed",
        "acc",
      ],
      ["wallet", "Общий оборот", money(data.total), "#009b83", "volume"],
      [
        "shield-exclamation-point",
        "Высокий риск",
        num(high.length),
        "#ee454f",
        "high",
      ],
    ];
    return `<div class="stats">${items
      .map(
        (
          [i, label, value, color, to],
          k,
        ) => `<button data-act="stat" data-val="${to}" class="panel stat stat${k}" style="--accent:${color}" title="${label}. График по датам с операциями, со сглаживанием"><span class="metric"><span>${icon(i, 17)}</span>${label}</span>
      <span class="statline"><strong class="${value.length > 13 ? "long" : ""}">${value}</strong>${k === 3 ? `<em>${num(Math.round((high.length / n) * 1000) / 10)}%</em>` : ""}</span>${spark(daily, k, color)}</button>`,
      )
      .join("")}</div>`;
  }
  function signals() {
    const dict = new Map();
    for (const t of high) dict.set(t.kind, (dict.get(t.kind) || 0) + 1);
    const list = [...dict].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0]),
    );
    return `<section class="panel signals"><div class="secthead"><h2>Сигналы риска</h2>${control("help", "info", "Как считаются сигналы")}</div>
      <div class="bars">${list.map(([k, n]) => `<button class="bar" data-act="signal" data-val="${k}">${icon(marksIcon[k] || "activity", 17)}<span>${names[k]}</span><span class="rail"><span style="width:${(100 * n) / list[0][1]}%"></span></span><b>${n}</b></button>`).join("") || `<p class="muted">Операций с риском от 70 в этом файле нет.</p>`}</div>
      <div class="signals-end">${btn("stat", null, `Все операции высокого риска ${icon("arrow-right", 16)}`, "link", "high")}</div></section>`;
  }
  function routeTop(full) {
    const c = route();
    return `<div class="route-top"><div class="secthead"><h2>${full ? names[c.kind] : "Маршрут денег"}</h2>
      <div class="route-nav">${control("route", "chevron-left", "Предыдущий маршрут", "-1")}<span>${routeNo + 1} <span>/ ${routes.length}</span></span>${control("route", "chevron-right", "Следующий маршрут", "1")}
      ${full ? "" : `<i></i>${control("expand", "maximize-2", "Открыть маршрут в графе")}`}</div></div>
      <div class="route-info">${full ? day(c.tx[0]) : `<span class="chip">${icon(marksIcon[c.kind], 14)}${names[c.kind]}</span>`}
      <b>${money(c.entry)}</b><i></i>${Math.round((c.tx.at(-1).time - c.tx[0].time) / 60000)} мин<i class="hide-xs"></i><span class="hide-xs">${c.tx.length} ${c.tx.length > 4 ? "переводов" : "перевода"}</span></div></div>`;
  }
  function player() {
    const c = route();
    return `<div class="player"><button class="play" data-act="play" aria-label="Воспроизвести маршрут">${icon("play", 17)}</button>
      <span id="now">${hm(c.tx[0])}</span><div class="steps">${c.tx.map((t, i) => `<button data-act="seek" aria-label="Шаг ${i + 1}, ${t.id}" title="${t.id} · ${hm(t)} · ${money(t.amount)}" data-val="${i + 1}"><i></i></button>`).join("")}</div><span>${hm(c.tx.at(-1))}</span>${control("rewind", "rotate-ccw", "Весь маршрут")}</div>`;
  }
  function board(full = false) {
    const hasRoute = !full ? routes.length > 0 : mode === "route";
    return `<section class="panel board ${full ? "large" : ""}">${hasRoute ? routeTop(full) : `<div class="secthead network-title"><h2>${esc(focusId)}</h2>${tag(accById.get(focusId))}${btn("account", null, "Профиль счёта", "link", focusId)}</div>`}
      <div class="plot"><div id="network"></div>${full ? `<div class="zooms">${control("zoom", "plus", "Увеличить", "1.25")}${control("zoom", "minus", "Уменьшить", "0.8")}${control("fit", "focus", "Вписать граф")}</div>` : ""}</div>
      ${hasRoute ? player() : legend()}</section>`;
  }
  const legend = () =>
    `<div class="legend"><span class="low"><i></i>0–39</span><span class="medium"><i></i>40–69</span><span class="high"><i></i>70–100</span> Риск счёта</div>`;
  const isRoute = () =>
    (tab === "home" && routes.length > 0) ||
    (tab === "graph" && mode === "route");
  function mount() {
    if (!$("#network")) return;
    const c = isRoute() ? route() : null;
    net = TraceNetwork.mount($("#network"), {
      data,
      root: c ? defaultRoot(c) : focusId,
      depth: tab === "home" ? 1 : depth,
      chain: c?.tx || null,
      step: null,
      onAccount: (id) => details("account", id),
      onEdge: (id) => details("transaction", id),
    });
  }
  function stop() {
    clearInterval(timer);
    timer = null;
  }
  function syncStep() {
    net?.setStep(step);
    const t = route().tx[(step || 1) - 1];
    $("#now").textContent = hm(t);
    const b = $(".play");
    b.innerHTML = icon(timer ? "pause" : "play", 17);
    b.setAttribute("aria-label", timer ? "Пауза" : "Воспроизвести маршрут");
    $$(".steps button").forEach((e, i) => e.classList.toggle("done", i < step));
    $$(".storyrow").forEach((e, i) =>
      e.classList.toggle("active", step === i + 1),
    );
  }
  function play() {
    if (timer) stop();
    else {
      if (!step || step === route().tx.length) step = 1;
      timer = setInterval(() => {
        if (step === route().tx.length) {
          stop();
          step = null;
        } else step++;
        syncStep();
      }, 1450);
    }
    syncStep();
  }
  function saved(action, id) {
    const on = marks.has(id);
    return control(
      action,
      on ? "bookmark-check" : "bookmark",
      on ? "Убрать отметку" : "Отметить для проверки",
      id,
      "iconbtn save " + (on ? "on" : ""),
    );
  }
  function mini(label, value) {
    return `<div><small>${label}</small><strong>${value}</strong></div>`;
  }
  function table(list, isAcc = false) {
    const labels = isAcc
      ? ["Счёт", "Операций", "Контрагенты", "Входящие", "Исходящие", "Риск", ""]
      : [
          "Операция",
          "Дата и время",
          "Отправитель",
          "Получатель",
          "Сумма",
          "Сигнал",
          "Риск",
          "",
        ];
    return `<div class="scroller"><table class="${isAcc ? "acct" : "txs"}"><thead><tr>${labels.map((l, i) => `<th scope="col" class="col${i}">${l}${l === "Риск" && (filters.order === "score" || tab === "home") ? icon("arrow-down", 13) : ""}</th>`).join("")}</tr></thead>
      <tbody>${list
        .map(
          (
            o,
          ) => `<tr data-open="${isAcc ? "account" : "transaction"}" data-id="${o.id}">
        <td>${btn(isAcc ? "account" : "transaction", null, o.id, "table-id", o.id)}</td>
        ${
          isAcc
            ? `<td>${num(o.list.length)}</td><td>${num(o.partners)}</td><td class="sum">${money(o.income)}</td><td class="sum">${money(o.expense)}</td>`
            : `<td class="sub">${day(o)} <span>${hm(o)}</span></td>
          <td>${btn("account", null, o.from, "table-acc", o.from)}${icon("arrow-right", 14)}</td><td>${btn("account", null, o.to, "table-acc", o.to)}</td>
          <td class="sum">${money(o.amount)}</td><td><span class="kind">${icon(marksIcon[o.kind] || "activity", 15)} ${names[o.kind]}</span></td>`
        }
        <td>${tag(o)}</td><td>${isAcc ? control("center", "network", "Связи счёта", o.id) : saved("save", o.id)}</td></tr>`,
        )
        .join("")}</tbody></table></div>`;
  }
  function dashboard() {
    const best = [...data.transactions]
      .sort((a, b) => b.score - a.score || b.amount - a.amount)
      .slice(0, 6);
    return `${overviewStats()}<div class="middle">${board()}${signals()}</div>${Studio.ribbon()}<section class="panel listpanel"><div class="secthead"><h2>Приоритетные операции</h2>${btn("nav", null, "Все операции " + icon("arrow-right", 16), "link", "tx")}</div>${table(best)}</section>`;
  }
  const opt = (val, label, ch) =>
    `<option value="${esc(val)}" ${val === ch ? "selected" : ""}>${esc(label)}</option>`;
  const select = (id, label, options, val) =>
    `<label class="select"><span class="sr">${label}</span><select id="${id}" aria-label="${label}">${options.map(([v, l]) => opt(v, l, val)).join("")}</select>${icon("chevron-down", 15)}</label>`;
  function listPage() {
    const isAcc = tab === "acc",
      list = isAcc ? data.accounts : data.transactions;
    const group =
      filters.group !== "" ? data.groups[Number(filters.group)] : null;
    return `<section class="panel listpanel full-list"><div class="toolbar">
      <label class="search">${icon("search", 17)}<input id="find" type="search" placeholder="${isAcc ? "Номер счёта" : "Операция, счёт или город"}" aria-label="Поиск" value="${esc(filters.q)}"></label>
      ${
        isAcc
          ? select(
              "group",
              "Сообщество",
              [
                ["", "Все сообщества"],
                ...data.groups.map((g, i) => [
                  String(i),
                  "Группа " + (i + 1) + " · " + g.ids.length + " сч.",
                ]),
              ],
              filters.group,
            )
          : select(
              "kind",
              "Сигнал",
              [
                ["", "Все сигналы"],
                ...[...new Set(list.map((t) => t.kind))].map((k) => [
                  k,
                  names[k],
                ]),
              ],
              filters.kind,
            ) +
            select(
              "channel",
              "Канал",
              [
                ["", "Все каналы"],
                ...[...new Set(list.map((t) => t.channel))].map((k) => [k, k]),
              ],
              filters.channel,
            )
      }
      ${select("order", "Сортировка", [["score", "Сначала риск"], [isAcc ? "expense" : "amount", isAcc ? "По расходам" : "По сумме"], isAcc ? ["partners", "По связям"] : ["time", "Сначала новые"]], filters.order)}
      ${control("reset", "rotate-ccw", "Сбросить фильтры")}</div>
      <div class="tabs">${Object.entries({ "": "Все", ...riskNames })
        .map(([k, l]) =>
          btn(
            "risk",
            null,
            l +
              " <span>" +
              num(
                list.filter(
                  (t) =>
                    (!k || t.level === k) &&
                    (!group || group.ids.includes(t.id)),
                ).length,
              ) +
              "</span>",
            "tab " + (!filters.saved && filters.risk === k ? "active" : ""),
            k,
          ),
        )
        .join("")}
      ${isAcc ? "" : btn("saved", "bookmark", "На проверке <span>" + marks.size + "</span>", "tab " + (filters.saved ? "active" : ""))}</div>
      <div id="rows"></div></section>${isAcc ? groupsPanel() : ""}`;
  }
  function renderRows() {
    const f = filters,
      isAcc = tab === "acc",
      source = isAcc ? data.accounts : data.transactions;
    const group =
      f.group === "" ? null : new Set(data.groups[Number(f.group)]?.ids);
    const q = f.q.toLowerCase().trim();
    const list = source.filter(
      (t) =>
        (!group || group.has(t.id)) &&
        (!f.risk || t.level === f.risk) &&
        (!f.saved || marks.has(t.id)) &&
        (!f.kind || t.kind === f.kind) &&
        (!f.channel || t.channel === f.channel) &&
        (!q ||
          (isAcc ? t.id : [t.id, t.from, t.to, t.city, t.timestamp].join(" "))
            .toLowerCase()
            .includes(q)),
    );
    list.sort(
      (a, b) =>
        b[f.order] - a[f.order] ||
        (isAcc
          ? a.id.localeCompare(b.id)
          : b.amount - a.amount || a.id.localeCompare(b.id)),
    );
    const last = Math.max(0, Math.ceil(list.length / pageSize) - 1);
    f.p = Math.min(f.p, last);
    const start = f.p * pageSize;
    $("#rows").innerHTML = list.length
      ? table(list.slice(start, start + pageSize), isAcc) +
        `<div class="pager"><span aria-live="polite">${num(start + 1)}–${num(Math.min(start + pageSize, list.length))} из ${num(list.length)}</span>
      <div>${btn("page", "chevron-left", '<span class="sr">Назад</span>', "iconbtn", "-1", f.p === 0 ? "disabled" : "")}${f.p + 1} / ${last + 1}${btn("page", "chevron-right", '<span class="sr">Далее</span>', "iconbtn", "1", f.p === last ? "disabled" : "")}</div></div>`
      : `<div class="empty">${icon("search-x", 32)}<h3>${f.saved && !marks.size ? "Нет отметок для проверки" : "Совпадений нет"}</h3><p>${f.saved && !marks.size ? "Используйте закладку в строке операции." : "Измените запрос или выберите другие фильтры."}</p>${btn("reset", null, "Сбросить фильтры", "btn")}</div>`;
  }
  function groupsPanel() {
    if (!data.groups.length) return "";
    return `<section class="panel groups"><h2>Сообщества по переводам высокого риска</h2><p class="muted">Счета в каждой группе связаны напрямую или через другие счета. При поиске групп направление перевода не учитывается.</p><div class="groupgrid">${data.groups.map((g, i) => btn("community", "network", `<span>Группа ${i + 1}<small>${g.ids.length} сч. · ${g.tx.length} оп.</small></span>${icon("chevron-right", 15)}`, "groupitem", i)).join("")}</div></section>`;
  }
  function graphPage() {
    const c = route(),
      a = accById.get(focusId),
      on = mode === "route",
      g = groupOf(a.id);
    const options = data.accounts.map((x) => [
      x.id,
      x.id + " · " + x.score + "/100",
    ]);
    return `<div class="graphbar"><div class="switch">
        ${routes.length ? btn("mode", "route", "Маршруты", "view " + (on ? "active" : ""), "route") : ""}
        ${btn("mode", "network", "Соседи", "view " + (!on ? "active" : ""), "around")}</div>
        ${
          on
            ? select(
                "routeIndex",
                "Маршрут",
                routes.map((r, i) => [
                  String(i),
                  `${i + 1}. ${names[r.kind]} · ${money(r.entry)}`,
                ]),
                String(routeNo),
              )
            : select("centerId", "Счёт в центре", options, focusId) +
              `<div class="switch">${[1, 2].map((n) => btn("depth", null, n === 1 ? "1 шаг" : "2 шага", "view " + (depth === n ? "active" : ""), n)).join("")}</div>`
        }
        ${btn("graphsvg", "download", "Граф SVG", "btn")}</div>
      <div class="graphgrid">${board(true)}<aside class="panel story">${
        on
          ? `<h2>Путь перевода</h2><p>${esc(c.summary)}</p>
        <div class="storylist">${c.tx.map((t, i) => `<div class="storyrow">${btn("seek", null, i + 1, "index", i + 1, 'aria-label="Показать шаг ' + (i + 1) + '"')}${btn("transaction", null, `<span>${t.from} → ${t.to}</span><small>${hm(t)} · ${t.id}</small>`, "storytx", t.id)}<b>${money(t.amount)}</b></div>`).join("")}</div>${legend()}`
          : `<h2>Счёт ${a.id}</h2>${reasons(a)}<div class="mini">${mini("Входящие", money(a.income))}${mini("Исходящие", money(a.expense))}${mini("Контрагенты", a.partners)}${mini("Операции", a.list.length)}</div>
        ${btn("account", "user-round", "Открыть профиль", "btn primary", a.id)}
        ${g < 0 ? "" : btn("community", "network", "Группа " + (g + 1) + " · " + data.groups[g].ids.length + " счетов", "btn", g)}${btn("report", "file-down", "Отчёт по счёту", "btn", a.id)}`
      }</aside></div>
        <p class="hint">${icon("mouse-pointer-click", 16)} Нажмите на счёт или стрелку, чтобы открыть детали. Перемещайте граф и меняйте масштаб колёсиком.</p>`;
  }
  function render() {
    Studio.cleanup();
    Modes.cleanup();
    stop();
    step = null;
    net?.destroy();
    net = null;
    document.title =
      (Modes.tabs[tab] ? Modes.title(tab) : Locale.text(titles[tab])) +
      " · TRACE Lite";
    header();
    if (Modes.tabs[tab]) {
      Modes.draw(tab);
      return;
    }
    if (tab === "bank") {
      $("#main").innerHTML =
        '<div id="bank"><div class="bnintro"><div><h1>Проверка перед переводом</h1><p>Учебный режим банка. Выберите пример или измените данные получателя.</p></div></div><div id="bnview" data-raw></div></div>';
      $("#bank .bnintro").insertAdjacentHTML("beforeend", storyButton());
      Bank.draw();
      return;
    }
    $("#main").innerHTML =
      heading() +
      (tab === "lab"
        ? Studio.page()
        : tab === "home"
          ? dashboard()
          : tab === "graph"
            ? graphPage()
            : listPage());
    if (tab === "lab") Studio.draw();
    if ($("#rows")) renderRows();
    mount();
  }
  function go(target, opts = {}) {
    filters = { ...defaultFilters(), ...opts };
    if (dlg.open) dlg.close();
    tab = target;
    render();
    window.scrollTo(0, 0);
  }
  function popup(title, html, wide = false) {
    if (timer) {
      stop();
      syncStep();
    }
    dlg.className = wide ? "drawer" : "popup";
    dlg.innerHTML = `<div class="dhead"><h2 id="dialogTitle">${esc(title)}</h2>${control("close", "x", "Закрыть")}</div><div class="dbody">${html}</div>`;
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
    dlg.querySelector('[data-act="close"]').focus({ preventScroll: true });
  }
  const reasons = (o) =>
    `<ul class="reasons">${o.reasons.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  const hero = (o) =>
    `<div class="hero ${o.level}"><strong>${o.score}</strong><div><b>${riskNames[o.level]} риск</b><small>Оценка из 100</small></div>${icon("shield-ellipsis", 32)}</div>`;
  const ethics = `<p class="note">${icon("shield-check", 18)}<span>Оценка помогает выбрать, что проверить. Решение остаётся за аналитиком.</span></p>`;
  function details(type, id) {
    if (type === "account") {
      const a = accById.get(id),
        g = groupOf(id);
      popup(
        "Счёт " + id,
        `${hero(a)}<div class="mini">${mini("Получено", money(a.income))}${mini("Отправлено", money(a.expense))}${mini("Операций", a.list.length)}${mini("Контрагентов", a.partners)}</div>
        <h3>Как рассчитан риск</h3>${reasons(a)}
        <div class="dbtns">${btn("center", "network", "Граф связей", "btn primary", id)}${btn("report", "file-down", "Отчёт CSV", "btn", id)}</div>
        ${Studio.shortcuts(id)}${Modes.linkProfile(id)}<div class="brief"><h3>${icon("file-text")} Справка аналитика</h3>${summary(a)}
          ${g < 0 ? "" : btn("community", "users-round", "Открыть группу " + (g + 1) + " · " + data.groups[g].ids.length + " сч.", "link", g)}</div>
        <h3>Операции счёта</h3><div class="related">${a.list
          .slice(0, 5)
          .map((t) =>
            btn(
              "transaction",
              null,
              `<span>${t.id}<small>${day(t)} · ${hm(t)}</small></span><b>${t.from === id ? "−" : "+"}${money(t.amount)}</b>${tag(t)}`,
              "entry",
              t.id,
            ),
          )
          .join("")}</div>
        ${btn("allTx", null, "Все операции счёта " + icon("arrow-right", 15), "link more", id)}${ethics}`,
        true,
      );
    } else {
      const t = txById.get(id),
        c = chainOf(id);
      popup(
        "Операция " + id,
        `${hero(t)}<div class="amountline"><strong>${money(t.amount)}</strong><span>${day(t)} · ${t.timestamp.slice(11)}</span></div>
        <div class="pair">${btn("account", null, "<small>Отправитель</small>" + t.from, "party", t.from)}${icon("move-right", 22)}${btn("account", null, "<small>Получатель</small>" + t.to, "party", t.to)}</div>
        <h3>${icon(marksIcon[t.kind] || "activity", 18)} ${names[t.kind]}</h3>${reasons(t)}
        <div class="properties"><span>Канал<b>${esc(t.channel)}</b></span><span>Город<b>${esc(t.city)}</b></span><span>Возраст счёта отправителя<b>${t.sender_account_age_days} дн.</b></span></div>
        ${btn(c < 0 ? "center" : "openRoute", "network", c < 0 ? "Связи отправителя" : "Показать весь маршрут", "btn primary wide", c < 0 ? t.from : c)}
        ${btn("save", marks.has(id) ? "bookmark-check" : "bookmark", marks.has(id) ? "Убрать отметку" : "Отметить для проверки", "btn wide", id)}${btn("check-bank", "landmark", "Проверить в банке", "btn wide", id)}${Modes.linkWhat(id)}${Studio.proof(id)}${ethics}`,
        true,
      );
    }
  }
  function summary(a) {
    const top = txById.get(a.ref);
    const n = a.list.filter((t) => t.to === a.id).length;
    const cases = a.list.filter((t) => t.score >= 70).slice(0, 3);
    return `<p>Входящих переводов — ${n}, исходящих — ${a.list.filter((t) => t.from === a.id).length}. ${a.high ? "В зоне высокого риска — " + a.high + "." : "Высоких оценок нет."}</p>
      <p>В первую очередь проверьте ${btn("transaction", null, top.id, "link", top.id)} на ${money(top.amount)}. ${esc(top.reasons[0])}</p>
      ${cases
        .filter((t) => t.id !== top.id)
        .map((t) => btn("transaction", null, t.id, "chip", t.id))
        .join(
          " ",
        )}<small>Автоматическая сводка по правилам, без внешнего ИИ</small>`;
  }
  function report(a) {
    const rows = [
      [
        "account_id",
        "account_score",
        "account_reasons",
        "transaction_id",
        "timestamp",
        "sender_account",
        "receiver_account",
        "amount",
        "channel",
        "city",
        "sender_account_age_days",
        "risk_score",
        "signal",
        "reasons",
        "marked",
      ],
    ];
    for (const t of a.list)
      rows.push([
        a.id,
        a.score,
        a.reasons.join(" "),
        t.id,
        t.timestamp,
        t.from,
        t.to,
        t.amount,
        t.channel,
        t.city,
        t.sender_account_age_days,
        t.score,
        names[t.kind],
        t.reasons.join(" "),
        marks.has(t.id) ? 1 : 0,
      ]);
    download(a.id + "-report.csv", "\uFEFF" + TraceCSV.stringify(rows));
  }
  function upload() {
    popup(
      "Загрузить CSV",
      `<p class="muted">Выберите вымышленную выписку. Данные обрабатываются только на этом устройстве.</p>
      <label class="drop" id="drop">${icon("cloud-upload", 37)}<b>Выберите файл или перетащите сюда</b><span>CSV в UTF-8 · до 10 МБ · до 10 000 операций</span>
      <input type="file" id="file" accept=".csv,text/csv" aria-label="Выбрать файл CSV"></label>
      <div id="uploadStatus" role="alert" hidden></div>
      <details><summary>Требования к колонкам</summary><p class="muted">${TRACE_DEMO.split("\n")[0].trim().split(",").map(esc).join(", ")}. Дата и время в формате ГГГГ-ММ-ДД ЧЧ:ММ:СС. Разделитель — запятая, точка с запятой, табуляция или |.</p></details>
      <div class="dbtns">${btn("demo", "refresh-cw", "Открыть демо", "btn")}${btn("sample", "download", "Скачать пример", "btn")}</div>`,
    );
    const drop = $("#drop");
    drop.ondragover = (e) => {
      e.preventDefault();
      drop.classList.add("over");
    };
    drop.ondragleave = () => drop.classList.remove("over");
    drop.ondrop = (e) => {
      e.preventDefault();
      drop.classList.remove("over");
      openFile(e.dataTransfer.files[0]);
    };
    $("#file").onchange = (e) => openFile(e.target.files[0]);
  }
  async function openFile(file) {
    if (!file || loading) return;
    loading = true;
    const status = $("#uploadStatus"),
      input = $("#file");
    status.hidden = false;
    status.className = "loading";
    status.textContent = "Проверяем колонки и ищем связи…";
    input.disabled = true;
    try {
      if (file.size > 10 * 1024 * 1024) throw new Error("Файл больше 10 МБ.");
      const text = new TextDecoder("utf-8", { fatal: true }).decode(
        await file.arrayBuffer(),
      );
      await new Promise((ok) => setTimeout(ok, 110));
      if (!dlg.open || !status.isConnected) return;
      load(text, file.name);
      notify(
        "Анализ завершён. Операций — " +
          num(data.transactions.length) +
          ", счетов — " +
          num(data.accounts.length) +
          ".",
      );
    } catch (err) {
      status.className = "error";
      status.textContent =
        (err instanceof TypeError
          ? "Не удалось прочитать файл. Проверьте кодировку UTF-8."
          : err.message) + " Предыдущий набор сохранён.";
    } finally {
      input.value = "";
      input.disabled = false;
      loading = false;
    }
  }
  function help() {
    popup(
      "Как устроен анализ",
      `<p>TRACE Lite анализирует всю выписку за выбранный период. Каждый перевод получает оценку по наиболее сильному совпадению с правилами.</p>
      ${legend()}<h3>Что проверять в первую очередь</h3>
      <p>В обзор попадают сигналы с оценкой от 70. Откройте строку, чтобы увидеть причины. Закладка добавляет перевод во вкладку «На проверке» на этом устройстве.</p>
      <h3>Как читать граф</h3><p>Число и цвет узла показывают риск счёта. Стрелка ведёт от отправителя к получателю. В маршруте нажмите ▶ для повтора по шагам. В режиме «Соседи» выберите глубину в один или два перехода.</p>
      <h3>Как оценивается счёт</h3><p>Берём максимум из исходящих оценок и 65% каждой входящей с округлением. За каждую повторную операцию высокого риска добавляем 4 балла, до 12. Итог ограничен 100 баллами.</p>
      <p>Компоненты графа строятся по операциям высокого риска. Общий контрагент может связать независимые случаи. Меток организаторов нет, доля сигналов не измеряет точность.</p>
      ${ethics}${btn("quality", "chart-column", "Проверка качества", "btn primary wide")}${btn("sample", "download", "Демонстрационный CSV", "btn wide")}`,
    );
  }
  function toggle(id) {
    if (marks.has(id)) marks.delete(id);
    else marks.add(id);
    try {
      localStorage.setItem(storageKey, JSON.stringify([...marks]));
    } catch {
      storageOK = false;
    }
    if (dlg.open) details("transaction", id);
    if (tab === "tx") {
      const y = window.scrollY;
      $("#main").innerHTML = heading() + listPage();
      renderRows();
      window.scrollTo(0, y);
    } else if (tab === "home") {
      $$('tr [data-act="save"]').forEach((b) => {
        if (b.dataset.val === id) b.outerHTML = saved("save", id);
      });
    }
    notify(
      (marks.has(id) ? "Отмечено для проверки" : "Отметка снята") +
        (storageOK ? "" : " · только в этой вкладке"),
    );
  }
  function exportGraph() {
    const svg = net.svg().cloneNode(true),
      rect = net.svg().getBoundingClientRect();
    svg.setAttribute("width", rect.width);
    svg.setAttribute("height", rect.height);
    svg.setAttribute("font-family", "Arial, sans-serif");
    svg
      .querySelectorAll("animateMotion,animate")
      .forEach((e) => e.parentNode?.remove());
    svg.querySelectorAll(".tn-edge-hit").forEach((e) => e.remove());
    download(
      "TRACE-graph.svg",
      new XMLSerializer().serializeToString(svg),
      "image/svg+xml",
    );
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"),
      r = e.target.closest("tr[data-open]");
    if (!b) {
      if (r) details(r.dataset.open, r.dataset.id);
      return;
    }
    const v = b.dataset.val;
    switch (b.dataset.act) {
      case "story":
        showStory();
        break;
      case "check-bank":
        Bank.choose(v);
        go("bank");
        break;
      case "nav":
        if (v === "graph" && tab === "home")
          mode = routes.length ? "route" : "around";
        go(v);
        break;
      case "upload":
        upload();
        break;
      case "demo":
        load(TRACE_DEMO, "transactions.csv");
        notify("Демонстрационный набор открыт");
        break;
      case "sample":
        download("transactions.csv", TRACE_DEMO);
        break;
      case "help":
        help();
        break;
      case "quality":
        TraceQuality(popup);
        break;
      case "close":
        dlg.close();
        break;
      case "results":
        download("results.csv", TraceCSV.results(data.transactions));
        break;
      case "stat":
        go(
          v === "acc" ? "acc" : "tx",
          v === "high"
            ? { risk: "high" }
            : v === "volume"
              ? { order: "amount" }
              : {},
        );
        break;
      case "signal":
        go("tx", { risk: "high", kind: v });
        break;
      case "transaction":
      case "account":
        details(b.dataset.act, v);
        break;
      case "report":
        report(accById.get(v));
        break;
      case "allTx":
        go("tx", { q: v });
        break;
      case "community":
        go("acc", { group: v });
        break;
      case "save":
        toggle(v);
        break;
      case "reset":
        go(tab);
        break;
      case "saved":
        go("tx", { saved: true });
        break;
      case "risk":
        filters.risk = v;
        filters.saved = false;
        filters.p = 0;
        render();
        break;
      case "page":
        filters.p += Number(v);
        renderRows();
        $(".full-list").scrollIntoView();
        break;
      case "route":
        routeNo = (routeNo + Number(v) + routes.length) % routes.length;
        render();
        break;
      case "play":
        play();
        break;
      case "seek":
      case "rewind":
        stop();
        step = Number(v) || null;
        syncStep();
        break;
      case "openRoute":
        routeNo = Number(v);
        mode = "route";
        go("graph");
        break;
      case "expand":
        mode = "route";
        go("graph");
        break;
      case "center":
        mode = "around";
        focusId = v;
        depth = 1;
        go("graph");
        break;
      case "mode":
        if (mode === "route" && v !== "route") focusId = defaultRoot(route());
        mode = v;
        render();
        break;
      case "depth":
        depth = Number(v);
        render();
        break;
      case "zoom":
        net.zoom(Number(v));
        break;
      case "fit":
        net.fit();
        break;
      case "graphsvg":
        exportGraph();
        break;
    }
  });
  document.addEventListener("input", (e) => {
    if (e.target.id === "find") {
      filters.p = 0;
      filters.q = e.target.value;
      renderRows();
    }
  });
  document.addEventListener("change", (e) => {
    const { id, value } = e.target;
    if (id === "centerId") {
      focusId = value;
      render();
    } else if (id === "routeIndex") {
      routeNo = Number(value);
      render();
    } else if (["channel", "kind", "order", "group"].includes(id)) {
      filters[id] = value;
      filters.p = 0;
      if (id === "group") render();
      else renderRows();
    }
  });
  dlg.addEventListener("click", (e) => {
    if (e.target !== dlg) return;
    const r = dlg.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dlg.close();
  });
  document.addEventListener("trace-locale", render);
  const requested = new URLSearchParams(location.search).get("demo");
  const landing =
    requested === "bank" || Object.hasOwn(Modes.tabs, requested)
      ? requested
      : "home";
  load(TRACE_DEMO, "transactions.csv", landing);
  if (requested === "story") showStory();
})();
