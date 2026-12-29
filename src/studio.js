(function () {
  const $ = (s) => document.querySelector(s);
  const L = (r, k, e) => ({ kk: k, en: e })[document.documentElement.lang] || r;
  let api,
    D,
    tab = "map",
    timeIndex,
    city = "",
    timer,
    net,
    sim,
    simStep = 0,
    ml,
    threshold = 65,
    wallets,
    caseList,
    current,
    aiAccount,
    chat = [],
    token = 0;
  let params = { amount: 1000000, count: 5, minutes: 10, fee: 3 };
  const tools = () => [
    ["map", "map-pin", L("Карта и время", "Карта мен уақыт", "Map & time")],
    ["sim", "sliders-horizontal", L("Симулятор", "Симулятор", "Simulator")],
    ["assistant", "scan-eye", L("ИИ-детектив", "ЖИ көмекшісі", "AI assistant")],
    ["ml", "chart-spline", "Isolation Forest"],
    ["crypto", "wallet", L("Кошельки", "Әмияндар", "Wallets")],
    ["cases", "folder-open", L("Расследования", "Тергеулер", "Cases")],
  ];
  const tool = (key, label, val = "", css = "btn", icon = "") =>
    `<button class="${css}" data-tool="${key}" data-value="${api.esc(val)}">${icon ? api.icon(icon, 16) : ""}${label}</button>`;
  function ribbon(full = false) {
    return `<div class="toolnav ${full ? "open" : "panel"}">${tools()
      .map(([k, i, l]) =>
        tool("tab", l, k, "tooltab " + (full && k === tab ? "chosen" : ""), i),
      )
      .join("")}</div>`;
  }
  function stop() {
    clearInterval(timer);
    timer = null;
  }
  function cleanup() {
    stop();
    net?.destroy();
    net = null;
  }
  function setup(args) {
    api = args;
    D = api.data;
    city = "";
    ml = null;
    wallets = null;
    timeIndex = D.sorted.length;
    aiAccount = D.chains[0]?.tx[0].to || D.accounts[0].id;
    sim = null;
    token++;
    TraceAI.cancel();
    chat = [];
    try {
      caseList = JSON.parse(
        localStorage.getItem(api.storageKey + ":cases") || "[]",
      ).filter(
        (c) =>
          api.acc.has(c.account) &&
          Array.isArray(c.ids) &&
          c.ids.every((id) => api.tx.has(id)),
      );
    } catch {
      caseList = [];
    }
    current = caseList[0] || null;
  }
  function page() {
    return ribbon(true) + '<div id="lab"></div>';
  }
  function draw() {
    if (!$("#lab")) return;
    cleanup();
    ({
      map: mapPage,
      sim: simPage,
      assistant: aiPage,
      ml: mlPage,
      crypto: cryptoPage,
      cases: casePage,
    })[tab]();
  }
  const summary = (label, value) =>
    `<div><small>${label}</small><strong>${value}</strong></div>`;
  const heading = (label, line) =>
    `<h2>${label}</h2><p class="muted">${line}</p>`;
  const transaction = (t) => api.btn("transaction", null, t.id, "link", t.id);
  const account = (id) => api.btn("account", null, id, "link", id);
  const when = (t) => t.timestamp.slice(5, 16).replace("-", ".");
  const row = (t, extra = "") =>
    `<div class="labrow"><div>${transaction(t)}<small>${when(t)} · ${api.esc(t.city)}</small></div><div>${api.money(t.amount)}<small>${t.from} → ${t.to}</small></div>${extra || api.tag(t)}</div>`;
  const cities = {
    Актобе: [57.17, 50.28, "Ақтөбе", "Aktobe"],
    Астана: [71.43, 51.13, "Астана", "Astana"],
    Алматы: [76.94, 43.24, "Алматы", "Almaty"],
    Шымкент: [69.59, 42.32, "Шымкент", "Shymkent"],
    Караганда: [73.1, 49.8, "Қарағанды", "Karaganda"],
    Уральск: [51.37, 51.23, "Орал", "Oral"],
    Атырау: [51.88, 47.1, "Атырау", "Atyrau"],
    Павлодар: [76.96, 52.28, "Павлодар", "Pavlodar"],
    Костанай: [63.62, 53.21, "Қостанай", "Kostanay"],
    Кызылорда: [65.5, 44.85, "Қызылорда", "Kyzylorda"],
    Семей: [80.24, 50.41, "Семей", "Semey"],
    Актау: [51.17, 43.65, "Ақтау", "Aktau"],
    Тараз: [71.37, 42.9, "Тараз", "Taraz"],
  };
  const cityName = (key) =>
    cities[key] ? L(key, cities[key][2], cities[key][3]) : key;
  const project = ([x, y]) => [48 + (x - 46.4) * 16.7, 42 + (55.5 - y) * 24];
  function mapPage() {
    $("#lab").innerHTML =
      `<div class="labgrid"><section class="panel labcard atlas">${heading(L("География операций", "Операциялар географиясы", "Transaction geography"), L("Стрелки соединяют города последовательных операций в найденных цепочках. Местоположение получателя в CSV не указано.", "Жебелер тізбектегі операциялардың қалаларын қосады. Алушының мекені белгісіз.", "Arrows link cities of successive transactions in detected paths. The CSV does not locate recipients."))}
 <div id="atlas"></div><div class="clockline">${tool("clock", "▶", "", "play")}<input aria-label="Timeline" type="range" id="moment" min="1" max="${D.sorted.length}" value="${timeIndex}"><strong id="clock"></strong></div>
 <div class="clocklinks">${tool("jump", L("Начало", "Басы", "Start"), 1, "link")}${D.chains.length ? tool("jump", L("Первый маршрут", "Алғашқы бағыт", "First route"), Math.min(...D.chains.map((c) => D.sorted.indexOf(c.tx.at(-1)) + 1)), "link") : ""}${tool("jump", L("Весь период", "Барлық кезең", "Full period"), D.sorted.length, "link")}</div></section>
 <aside class="panel labcard"><div class="secthead"><h2 id="maphead"></h2>${tool("city", L("Все города", "Барлық қала", "All cities"), "", "link")}</div><div id="insights"></div></aside></div>`;
    $("#moment").oninput = (e) => {
      stop();
      timeIndex = +e.target.value;
      plot();
    };
    plot();
  }
  function plot() {
    const prefix =
      timeIndex === D.sorted.length
        ? D
        : TraceEngine.analyze(D.sorted.slice(0, timeIndex));
    const path = KZ_SHAPE.map(
      (r) => "M" + r.map((x) => project(x).join(",")).join("L") + "Z",
    ).join(" ");
    const count = new Map(),
      links = new Map();
    for (const t of prefix.sorted) {
      if (!count.has(t.city)) count.set(t.city, { n: 0, h: 0 });
      const c = count.get(t.city);
      c.n++;
      c.h += Number(t.score >= 70);
    }
    for (const c of prefix.chains)
      for (const t of c.tx)
        for (const z of c.tx) {
          if (
            t.to !== z.from ||
            z.time <= t.time ||
            t.city === z.city ||
            !cities[t.city] ||
            !cities[z.city]
          )
            continue;
          if (city && city !== t.city && city !== z.city) continue;
          links.set(t.city + "-" + z.city, [t.city, z.city]);
        }
    const lanes = [...links.values()]
      .map(([u, v], i) => {
        const [x, y] = project(cities[u]),
          [a, b] = project(cities[v]),
          d = `M${x},${y} Q${(x + a) / 2},${Math.max(12, Math.min(y, b) - Math.hypot(x - a, y - b) * 0.16)} ${a},${b}`;
        return `<path d="${d}" class="flight"/><path transform="translate(${(x + a) / 2},${(y + b) / 4 + Math.max(12, Math.min(y, b) - Math.hypot(x - a, y - b) * 0.16) / 2}) rotate(${(Math.atan2(b - y, a - x) * 180) / Math.PI})" d="M-7 -5L7 0L-7 5Z" fill="#2155df"/><circle r="4.8" fill="#235bff"><animateMotion dur="${2 + (i % 3) * 0.6}s" repeatCount="indefinite" path="${d}"/></circle>`;
      })
      .join("");
    const dots = [...count]
      .filter(([k]) => cities[k])
      .map(([k, o]) => {
        const [x, y] = project(cities[k]),
          r = 7 + Math.min(12, Math.sqrt(o.n) * 0.65);
        return `<g transform="translate(${x} ${y})" tabindex="0" role="button" aria-label="${cityName(k)} ${o.n}" data-tool="city" data-value="${k}" class="place"><circle r="${r + 6}" fill="#3267ef" opacity=".13"/><circle r="${r}" fill="${city === k ? "#152851" : o.h ? "#e94754" : "#168773"}" stroke="white" stroke-width="3"/><text y="${k === "Караганда" ? r + 20 : -r - 9}" text-anchor="middle">${cityName(k)}</text><title>${o.h} / ${o.n}</title></g>`;
      })
      .join("");
    $("#atlas").innerHTML =
      `<svg viewBox="0 0 810 465" role="group" aria-label="Kazakhstan"><path d="${path}" fill="var(--land)" stroke="#8eaceb" stroke-width="2"/>${lanes}${dots}</svg>`;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches)
      $("#atlas svg").pauseAnimations?.();
    const list = prefix.sorted.filter((t) => !city || t.city === city),
      hot = list.filter((t) => t.score >= 70),
      other = [...count.keys()].filter((k) => !cities[k]);
    $("#clock").textContent = prefix.sorted.at(-1).timestamp.slice(0, 16);
    $("[data-tool=clock]").textContent = timer ? "Ⅱ" : "▶";
    $("#moment").value = timeIndex;
    $("#maphead").textContent = city
      ? cityName(city)
      : L("Срез по времени", "Уақыт кесіндісі", "Snapshot");
    $("#insights").innerHTML =
      `<div class="mini">${summary("Операции", list.length)}${summary("Высокий риск", hot.length)}${summary(L("Маршруты", "Бағыттар", "Routes"), prefix.chains.filter((c) => !city || c.tx.some((t) => t.city === city)).length)}${summary(L("Смена города", "Қала ауысуы", "City change"), list.filter((t) => t.kind === "travel").length)}</div><small>${L("Риск пересчитан на выбранный момент. Красный узел означает наличие высокого риска.", "Тәуекел сол сәтке есептелді. Қызыл нүктеде жоғары тәуекел бар.", "Risk is recalculated up to this point. Red marks cities with high-risk events.")}</small>
 ${other.length ? `<small>${L("Без координат", "Координатсыз", "Unmapped")} · ${other.map(api.esc).join(", ")}</small>` : ""}
 <h3>${L("Последние сигналы", "Соңғы белгілер", "Latest signals")}</h3>${
   hot
     .slice(-4)
     .reverse()
     .map((t) => row(t))
     .join("") || "—"
 }
 <small>${L("Карточки открывают полную историю.", "Карточка толық тарихты көрсетеді.", "Details show the complete history.")}</small>`;
    $("#atlas svg").onkeydown = (e) => {
      if (["Enter", " "].includes(e.key)) {
        e.preventDefault();
        e.target
          .closest("[data-tool]")
          ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
      }
    };
  }
  function simPage() {
    const field = (id, label, min, max, step) =>
      `<label>${label}<input name="${id}" type="number" value="${params[id]}" min="${min}" max="${max}" step="${step}" required></label>`;
    $("#lab").innerHTML =
      `<div class="labgrid simgrid"><form class="panel labcard" id="simform">${heading(L("Создайте цепочку", "Тізбек құру", "Build a chain"), L("Используем те же правила в отдельной учебной выписке.", "Ережелер бөлек оқу файлында қолданылады.", "Run the same rules in a separate simulation."))}
 ${field("amount", L("Стартовая сумма, ₸", "Бастапқы сома, ₸", "Initial amount, ₸"), 100, 1e10, 0.01)}
 ${field("count", L("Посредники", "Делдалдар", "Intermediaries"), 1, 7, 1)}
 ${field("minutes", L("Интервал, мин", "Аралық, мин", "Delay, min"), 1, 360, 1)}
 ${field("fee", L("Комиссия за шаг, %", "Әр қадамның комиссиясы, %", "Fee per step, %"), 0, 50, 0.1)}
 <button class="btn primary wide">${L("Запустить симуляцию", "Симуляцияны бастау", "Run simulation")}</button>
 ${tool("slow", L("Сравнить с паузой 3 часа", "3 сағат үзіліспен салыстыру", "Try a 3-hour delay"), "", "btn wide")}</form>
 <section class="panel labcard"><div class="secthead"><h2>${L("Путь перевода", "Аударым жолы", "Transfer path")}</h2>${tool("simcsv", "CSV", "", "btn", "download")}</div><div id="simstats" class="simstats"></div><div id="simnet"></div><div id="simsteps"></div><div id="simwhy" class="notice"></div></section></div>`;
    $("#simform").onsubmit = (e) => {
      e.preventDefault();
      params = Object.fromEntries(
        [...new FormData(e.target)].map(([k, v]) => [k, +v]),
      );
      simulate(true);
    };
    simulate(false);
  }
  function simulate(run) {
    stop();
    net?.destroy();
    sim = Analytics.simulate(params);
    const list = sim.sorted;
    $("#simstats").innerHTML =
      summary(
        L("На выходе", "Соңғы сома", "Received"),
        api.money(list.at(-1).amount),
      ) +
      summary(
        "Высокий риск",
        list.filter((t) => t.score >= 70).length + " / " + list.length,
      ) +
      summary(
        L("Время", "Уақыт", "Duration"),
        params.minutes * params.count + L(" мин", " мин", " min"),
      );
    net = TraceNetwork.mount($("#simnet"), {
      data: sim,
      root: list[0].to,
      chain: list,
      step: null,
      onAccount: (id) =>
        simSelect(list.findIndex((t) => t.from === id || t.to === id) + 1),
      onEdge: (id) => simSelect(list.findIndex((t) => t.id === id) + 1),
    });
    $("#simsteps").innerHTML =
      tool("replay", "▶", "", "play") +
      list.map((t, i) => tool("simstep", i + 1, i + 1, "btn")).join("");
    simSelect(run ? 1 : 0);
    if (run)
      timer = setInterval(() => {
        if (simStep === list.length) {
          stop();
          simSelect(0);
        } else simSelect(simStep + 1);
      }, 1250);
  }
  function simSelect(i) {
    simStep = i;
    net.setStep(i || null);
    const t = sim.sorted[Math.max(0, i - 1)];
    document
      .querySelectorAll("[data-tool=simstep]")
      .forEach((b, j) => b.classList.toggle("primary", j + 1 === i));
    $("#simwhy").innerHTML =
      `<b>${sim.chains.length ? L("Цепочка выявлена", "Тізбек анықталды", "Chain detected") : L("Цепочка не выявлена", "Тізбек анықталмады", "Chain missed")} · ${t.id} · ${t.score}/100</b><p>${sim.chains.length ? api.esc(t.reasons[0]) : L("Нужно от трёх переводов по 10 000 ₸ и выше. Каждый следующий шаг — в течение часа с сохранением 85–102% суммы.", "Кемінде үш аударым, әрқайсысы 10 000 ₸-ден бастап. Бір сағат ішінде соманың 85–102% сақталуы керек.", "Requires 3+ transfers ≥10,000 ₸, each hop within an hour retaining 85–102%.")}</p>`;
  }
  function mlPage() {
    ml ??= Analytics.forest(D.transactions);
    $("#lab").innerHTML =
      `<div class="labgrid simgrid"><aside class="panel labcard">${heading("Isolation Forest", L("80 деревьев ищут редкие сочетания восьми признаков. Метки и риск по правилам в модель не входят.", "80 ағаш сегіз белгінің сирек үйлесімін іздейді. Модель ережелер бағасын немесе таңбаларды қолданбайды.", "80 trees isolate unusual combinations of eight features. No labels or rule scores are used."))}
 <label>${L("Порог аномалии", "Аномалия шегі", "Outlier threshold")} <output id="cut"></output><input type="range" min="30" max="95" id="mlcut" value="${threshold}"></label><div class="mini" id="comparison"></div>
 <p class="muted">${L("Признаки — сумма, возраст счёта, время суток, активность двух сторон, пауза между платежами, смена города и доля недавнего поступления.", "Белгілер — сома, шот жасы, тәулік мезгілі, екі тараптың белсенділігі, төлем аралығы, қала ауысуы мен соңғы түсім үлесі.", "Features include amount, account age, time of day, activity on both sides, delay, city change and share of a recent inflow.")}</p>
 <p class="notice">${L("Редкость не доказывает мошенничество. Модель не меняет results.csv.", "Сирек оқиға алаяқтықты дәлелдемейді. Модель results.csv файлын өзгертпейді.", "Rarity is not proof of fraud. This model does not alter results.csv.")}</p>${tool("mlcsv", L("Скачать сравнение", "Салыстыруды жүктеу", "Download comparison"), "", "btn wide", "download")}</aside>
 <section class="panel labcard"><div class="secthead"><h2>${L("Сравнение оценок", "Бағаларды салыстыру", "Score comparison")}</h2><select id="mlfilter" aria-label="Filter"><option value="all">${L("Все операции", "Барлығы", "All transfers")}</option><option value="diff">${L("Только расхождения", "Тек айырмашылықтар", "Disagreements")}</option></select></div><div class="mlhead"><b>${L("Операция", "Операция", "Transaction")}</b><b>ML / 100</b><b>${L("Правила", "Ережелер", "Rules")}</b></div><div id="mlitems"></div></section></div>`;
    const update = () => {
      threshold = +$("#mlcut").value;
      $("#cut").textContent = threshold;
      const f = ml.filter((x) => x.score >= threshold),
        both = f.filter((x) => x.t.score >= 70).length,
        other = ml.filter((x) => x.score < threshold && x.t.score >= 70).length;
      $("#comparison").innerHTML =
        summary(L("Оба метода", "Екі әдіс те", "Both"), both) +
        summary(L("Только ML", "Тек ML", "ML only"), f.length - both) +
        summary(L("Только правила", "Тек ережелер", "Rules only"), other) +
        summary(
          L("Ни один", "Ешқайсысы", "Neither"),
          ml.length - f.length - other,
        );
      $("#mlitems").innerHTML =
        ml
          .filter(
            (x) =>
              $("#mlfilter").value === "all" ||
              x.score >= threshold !== x.t.score >= 70,
          )
          .slice(0, 100)
          .map(
            ({ t, score }) =>
              `<div class="mlhead"><div>${transaction(t)}<small>${api.money(t.amount)}</small></div><div class="mlbar"><span><i style="width:${score}%;background:${score >= threshold ? "#7957df" : "#8294bc"}"></i></span>${score}</div><div>${api.tag(t)}</div></div>`,
          )
          .join("") || "—";
    };
    $("#mlcut").oninput = update;
    $("#mlfilter").onchange = update;
    update();
  }
  function cryptoPage() {
    $("#lab").innerHTML =
      `<div class="labgrid simgrid"><aside class="panel labcard">${heading(L("Криптопереводы", "Криптоаударымдар", "Crypto transfers"), L("Второй CSV содержит кошелёк, эквивалент в тенге и время в часовом поясе выписки. Только вымышленные данные.", "Екінші CSV-де әмиян, теңгедегі сома және үзінді уақыты беріледі. Тек ойдан шығарылған деректер.", "Second CSV with wallet, KZT equivalent and time on the same clock as the statement. Synthetic data only."))}
 <code>wallet,amount,timestamp<br>WALLET-01,658000,<wbr>2026-11-28 21:14:00</code>
 <label class="drop">${api.icon("file-up", 28)}${L("Загрузить второй CSV", "Екінші CSV жүктеу", "Upload second CSV")}<input type="file" id="cryptoFile" accept=".csv" aria-label="Wallet CSV"></label>
 <div role="alert" id="walletError"></div>${tool("cryptoDemo", L("Сопоставить с примером", "Мысалмен салыстыру", "Match sample"), "", "btn primary wide")}
 ${tool("cryptoCsv", L("Скачать пример", "Үлгіні жүктеу", "Download sample"), "", "btn wide", "download")}</aside>
 <section class="panel labcard">${heading(L("Связи со счетами", "Шоттармен байланыс", "Account links"), L("Ищем поступление за предыдущий час, после которого на кошелёк ушло 95–100% суммы. При нескольких вариантах выбираем ближайший по времени и доле. Совпадение не доказывает владение кошельком.", "Соңғы сағатта түскен соманың 95–100%-ына тең аударымды іздейміз. Баламалар болса, уақыт пен үлес бойынша ең жақынын таңдаймыз. Сәйкестік әмиян иесін дәлелдемейді.", "Find a prior inflow within one hour with 95–100% of its value sent to a wallet. Rank by delay and retained share. A match does not prove ownership."))}<div id="walletHits"></div></section></div>`;
    $("#cryptoFile").onchange = async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        if (f.size > 2e6) throw Error("CSV > 2 MB");
        const raw = await f.text();
        if (e.target.isConnected) match(raw, f.name);
      } catch (error) {
        if ($("#walletError")) $("#walletError").textContent = error.message;
      } finally {
        e.target.value = "";
      }
    };
    showWallets();
  }
  function match(raw, name) {
    try {
      wallets = { ...Analytics.wallets(raw, D.sorted), name };
      $("#walletError").textContent = "";
      showWallets();
    } catch (e) {
      $("#walletError").textContent = e.message;
    }
  }
  function showWallets() {
    $("#walletHits").innerHTML = wallets
      ? `<h3>${api.esc(wallets.name)} · ${wallets.hits.length} / ${wallets.payments.length} ${L("совпадений", "сәйкестік", "matches")}</h3>${wallets.hits.map(({ t, pay, gap, diff, alternatives }) => `<div class="walletrow"><div>${transaction(t)}<small>${api.money(t.amount)}</small></div>→ ${account(t.to)} → <div><b>${api.esc(pay.wallet)}</b><small>${api.money(pay.amount)}</small></div><small>${pay.ts} · ${Math.round(gap)} min · ${(100 * (1 - diff)).toFixed(1)}% · ${L("Кандидаты", "Үміткерлер", "Candidates")} ${alternatives}</small></div>`).join("")}`
      : `<div class="empty">${api.icon("wallet", 38)}${L("Загрузите CSV или выберите учебный пример.", "CSV жүктеңіз немесе мысалды таңдаңыз.", "Upload a CSV or try the sample.")}</div>`;
  }
  function aiPage() {
    const a = api.acc.get(aiAccount);
    $("#lab").innerHTML =
      `<div class="labgrid simgrid"><aside class="panel labcard"><h2>${L("Профиль счёта", "Шот профилі", "Account profile")}</h2><label>${L("Счёт", "Шот", "Account")}<select id="aiAccount">${D.accounts.map((x) => `<option ${a === x ? "selected" : ""} value="${x.id}">${x.id} · ${x.score}/100</option>`).join("")}</select></label>
 <div class="mini">${summary("Получено", api.money(a.income))}${summary("Отправлено", api.money(a.expense))}${summary("Операции", a.list.length)}${summary("Высокий риск", a.high)}</div>${api.btn("center", "network", "Граф связей", "btn wide", a.id)}
 <p class="muted">${L("Qwen2.5 · 0,5 млрд параметров. Первый запуск загружает модель и среду из Hugging Face и jsDelivr. Около 540 МБ, нужен запас памяти. Данные остаются в браузере.", "Qwen2.5 · 0,5 млрд параметр. Алғашқы жүктеу Hugging Face және jsDelivr арқылы шамамен 540 МБ. Қосымша жад қажет. Деректер браузерде қалады.", "Qwen2.5 · 0.5B. First run downloads about 540 MB from Hugging Face and jsDelivr. Requires free memory. Data stays in this browser.")}</p></aside>
 <section class="panel labcard">${heading(L("ИИ-детектив", "ЖИ көмекшісі", "AI assistant"), L("Черновик для аналитика. Сверяйте выводы с доказательствами.", "Талдаушыға арналған жоба. Қорытындыны деректермен салыстырыңыз.", "Draft for review. Verify every claim against the evidence."))}
 <div class="notice"><b>${L("Сводка по правилам", "Ереже бойынша", "Rule summary")} · ${account(a.id)}</b><p>${api.esc(a.list.find((t) => t.id === a.ref).reasons[0])}</p>
 <div class="links">${a.list.slice(0, 4).map(transaction).join(" ")}</div></div>
 <div id="messages"></div><form id="ask"><label>${L("Вопрос к модели", "Модельге сұрақ", "Question for the model")}<textarea required maxlength="250" id="question">${L("Какие связи стоит проверить и почему?", "Қандай байланыстарды тексеру керек және неге?", "Which links should I review and why?")}</textarea></label>
 <label><select id="answerMode" aria-label="Answer mode"><option value="guided">${L("Qwen выбирает направление проверки", "Qwen тексеру бағытын таңдайды", "Qwen selects a review focus")}</option><option value="free">${L("Свободный ответ Qwen · медленнее", "Qwen еркін жауабы · баяу", "Free response · slower")}</option></select></label><button class="btn primary" id="aiSend">${L("Спросить Qwen", "Qwen-нен сұрау", "Ask Qwen")}</button> ${tool("cancel", L("Остановить", "Тоқтату", "Stop"))}</form><p id="aiState" class="muted" role="status"></p></section></div>`;
    $("#aiAccount").onchange = (e) => {
      cancelAI();
      aiAccount = e.target.value;
      chat = [];
      draw();
    };
    showChat();
    $("#ask").onsubmit = (e) => {
      e.preventDefault();
      const question = $("#question").value.trim();
      if (!question) return;
      const sample = a.list.slice(0, 3),
        refs = sample.map((t) => t.id);
      const facts = sample
        .map(
          (t, i) =>
            `#${i + 1} ${t.from === a.id ? "out" : "in"} ${t.amount} KZT, ${t.score}/100, ${api.label(TraceEngine.names[t.kind])}, ${t.timestamp.slice(11, 16)}`,
        )
        .join("; ");
      const link = D.chains.find((c) => c.tx.some((t) => refs.includes(t.id)));
      const context = link
        ? " Path: " +
          link.tx.length +
          " transfers; " +
          link.entry +
          " → " +
          link.exit +
          " KZT."
        : "";
      const request = [
        {
          role: "system",
          content: L(
            "По фактам учебной операции сформулируй один конкретный вопрос для ручной проверки. Только вопрос на русском языке.",
            "Осы деректер бойынша қазақша бір тексеру сұрағын қой.",
            "Write one specific question in English to verify the simulated payment. Use the facts below.",
          ),
        },
        {
          role: "user",
          content: `Risk ${a.score}/100, ${a.partners} counterparties. ${facts}${context} ${question.replace(/(ACC|T)\d{3,}/gi, "[ID]")}`,
        },
      ];
      const guided = $("#answerMode").value === "guided";
      const messages = guided
        ? [
            {
              role: "user",
              content:
                "Choose the best banking review focus. A: network and links. B: amount and cash flow. C: timing. Reply A, B or C only. " +
                a.score +
                "/100, " +
                a.partners +
                " peers, " +
                sample[0].kind +
                ". " +
                question,
            },
          ]
        : request;
      const turn = ++token;
      const lead = api.tx.get(a.ref);
      const basis = [
        ...lead.reasons.map(api.label),
        link && lead.kind !== "split" ? api.label(link.summary) : "",
        L(
          "Сверьте назначение перевода и связь сторон.",
          "Аударым мақсатын және тараптардың байланысын тексеріңіз.",
          "Check the purpose of payment and the relationship between parties.",
        ),
      ].join(" ");
      const record = { question, answer: "", basis, refs };
      chat.push(record);
      showChat();
      $("#aiState").textContent = L(
        "Подготовка модели…",
        "Модельді дайындау…",
        "Preparing model…",
      );
      $("#aiSend").disabled = true;
      TraceAI.ask({ messages, guided }, (response) => {
        if (turn !== token || !$("#aiState")) return;
        if (response.part !== undefined) {
          record.answer += response.part;
          showChat();
          return;
        }
        if (response.percent != null) {
          $("#aiState").textContent =
            response.percent >= 100
              ? L(
                  "Qwen формирует ответ…",
                  "Qwen жауап дайындауда…",
                  "Qwen is writing…",
                )
              : "Qwen · " + response.percent + "%";
          return;
        }
        $("#aiSend").disabled = false;
        $("#aiState").textContent = response.error
          ? L(
              "Модель недоступна. Проверьте сеть и свободную память. Сводка по правилам доступна выше.",
              "Модель қолжетімсіз. Желі мен жадты тексеріңіз.",
              "Model unavailable. Check your network and available memory.",
            )
          : "";
        if (response.answer) {
          const focus = {
            A:
              L(
                "Связи. Контрагентов — ",
                "Байланыс. Серіктестер — ",
                "Network. Counterparties — ",
              ) +
              a.partners +
              ". " +
              (link
                ? api.label(link.summary)
                : L(
                    "Проверьте связь с получателем по первой операции.",
                    "Бірінші операциядағы алушымен байланысты тексеріңіз.",
                    "Check the payee link in the first transaction.",
                  )),
            B:
              L("Оборот. Получено ", "Айналым. Кіріс ", "Volume. Received ") +
              api.money(a.income) +
              " · " +
              L("отправлено ", "шығыс ", "sent ") +
              api.money(a.expense) +
              ". " +
              L(
                "Сопоставьте суммы с подтверждающими документами.",
                "Соманы құжаттармен салыстырыңыз.",
                "Reconcile the figures with supporting records.",
              ),
            C:
              L(
                "Время. Сверьте события вокруг ",
                "Уақыт. Осы уақытты тексеріңіз ",
                "Timing. Review events near ",
              ) +
              lead.timestamp +
              " (" +
              lead.id +
              "). " +
              (link
                ? Math.round((link.tx.at(-1).time - link.tx[0].time) / 60000) +
                  " min · " +
                  link.tx[0].id +
                  " → " +
                  link.tx.at(-1).id
                : ""),
          };
          record.answer = guided
            ? focus[response.answer.trim()]
            : response.answer.replace(/\*\*/g, "");
          showChat();
          $("#question").value = "";
        }
      });
    };
  }
  function showChat() {
    $("#messages").innerHTML = chat
      .map(
        (m) =>
          `<article><b>${api.esc(m.question)}</b><p>${api.esc(m.basis)}</p>${m.answer ? "<p><b>Qwen · " + L("Черновик", "Жоба", "Draft") + "</b> " + api.esc(m.answer) + "</p>" : ""}${m.refs.map((id, i) => "#" + (i + 1) + " " + transaction(api.tx.get(id))).join(" · ")}</article>`,
      )
      .join("");
  }
  function cancelAI() {
    token++;
    TraceAI.cancel();
    if ($("#aiSend")) {
      $("#aiSend").disabled = false;
      $("#aiState").textContent = "";
    }
  }
  function persist() {
    try {
      localStorage.setItem(api.storageKey + ":cases", JSON.stringify(caseList));
    } catch {
      api.notify(
        L(
          "Хранилище недоступно. Дело сохранено только в этой вкладке.",
          "Тек осы бетте сақталды.",
          "Browser storage unavailable. This tab only.",
        ),
      );
    }
  }
  function createCase(id, tx, note = "") {
    const a = api.acc.get(id);
    current = {
      account: id,
      title: L("Проверка", "Тексеру", "Review") + " " + id,
      ids: [tx || a.ref],
      status: 0,
      note,
    };
    caseList.unshift(current);
    persist();
    tab = "cases";
    api.go("lab");
  }
  function casePage() {
    const stages = [
      L("Новое", "Жаңа", "New"),
      L("На проверке", "Тексерілуде", "In review"),
      L("Завершено", "Аяқталды", "Closed"),
    ];
    $("#lab").innerHTML =
      `<div class="labgrid simgrid"><aside class="panel labcard">${heading(L("Мои дела", "Істерім", "My cases"), L("Заметки сохраняются в этом браузере для текущей выписки.", "Жазбалар осы үзінді үшін браузерде сақталады.", "Notes are saved in this browser for this statement."))}
 <label>${L("Счёт для нового дела", "Жаңа істің шоты", "New case account")}<select id="newcase">${D.accounts.map((a) => `<option value="${a.id}">${a.id} · ${a.score}/100</option>`).join("")}</select></label>
 ${tool("create", L("Создать дело", "Іс ашу", "Open case"), "", "btn primary wide", "plus")}
 ${caseList.map((c, i) => tool("pick", api.esc(c.title) + "<small>" + stages[c.status] + " · " + c.account + "</small>", i, "casebtn " + (c === current ? "chosen" : ""))).join("")}</aside>
 <section class="panel labcard">${
   !current
     ? `<div class="empty">${api.icon("folder-open", 36)}${L("Выберите счёт и создайте дело.", "Шотты таңдап, іс ашыңыз.", "Choose an account and open a case.")}</div>`
     : `<div class="secthead">${account(current.account)}${tool("pdf", L("Скачать досье PDF", "PDF жүктеу", "Download PDF"), "", "btn primary", "file-down")}</div>
 <label>${L("Название дела", "Іс атауы", "Case title")}<input id="caseName" maxlength="90" value="${api.esc(current.title)}"></label>
 <label>${L("Статус", "Мәртебесі", "Status")}<select id="caseStatus">${stages.map((s, i) => `<option value="${i}" ${i === current.status ? "selected" : ""}>${s}</option>`).join("")}</select></label>
 <label>${L("Заметки аналитика", "Талдаушы жазбалары", "Analyst notes")}<textarea id="caseNote" maxlength="1200">${api.esc(current.note)}</textarea></label>
 <div class="secthead"><h3>${L("Доказательства", "Дәлелдер", "Evidence")} · ${current.ids.length}</h3>${tool("include", L("Добавить отмеченные", "Белгіленгендерді қосу", "Add bookmarked"), "", "link", "bookmark")}</div>
 <div class="evidence">${current.ids.map((id, i) => row(api.tx.get(id), tool("remove", "×", i, "btn"))).join("")}</div>
 <form id="addProof"><input aria-label="Transaction ID" list="ids" placeholder="transaction_id" required><datalist id="ids">${D.sorted.map((t) => `<option value="${t.id}"></option>`).join("")}</datalist><button class="btn">${L("Добавить", "Қосу", "Add")}</button></form>`
 }</section></div>`;
    if (!current) return;
    const update = () => {
      current.title = $("#caseName").value.trim() || current.account;
      current.status = +$("#caseStatus").value;
      current.note = $("#caseNote").value;
      persist();
      const b = $(".casebtn.chosen");
      b.innerHTML =
        api.esc(current.title) +
        "<small>" +
        stages[current.status] +
        " · " +
        current.account +
        "</small>";
    };
    for (const el of ["#caseName", "#caseStatus", "#caseNote"])
      $(el).oninput = update;
    $("#addProof").onsubmit = (e) => {
      e.preventDefault();
      const id = e.target.querySelector("input").value.trim();
      if (!api.tx.has(id))
        return api.notify(
          L("Операция не найдена", "Операция табылмады", "Unknown transaction"),
        );
      current.ids = [...new Set([...current.ids, id])];
      persist();
      draw();
    };
  }
  function act(key, v) {
    switch (key) {
      case "tab":
        tab = v;
        api.go("lab");
        break;
      case "city":
        city = v;
        plot();
        break;
      case "jump":
        stop();
        timeIndex = +v;
        plot();
        break;
      case "clock":
        if (timer) {
          stop();
          plot();
          break;
        }
        if (timeIndex >= D.sorted.length) timeIndex = 1;
        timer = setInterval(() => {
          timeIndex = Math.min(
            D.sorted.length,
            timeIndex + Math.ceil(D.sorted.length / 70),
          );
          if (timeIndex === D.sorted.length) stop();
          plot();
        }, 420);
        plot();
        break;
      case "slow":
        $("#simform").elements.minutes.value = 180;
        $("#simform").requestSubmit();
        break;
      case "simstep":
        stop();
        simSelect(+v);
        break;
      case "replay":
        simulate(true);
        break;
      case "simcsv": {
        const fields = [
          "transaction_id",
          "timestamp",
          "sender_account",
          "receiver_account",
          "amount",
          "channel",
          "city",
          "sender_account_age_days",
        ];
        api.download(
          "simulation.csv",
          TraceCSV.stringify([
            fields,
            ...sim.sorted.map((t) => fields.map((k) => t[k])),
          ]),
        );
        break;
      }
      case "mlcsv":
        api.download(
          "comparison.csv",
          TraceCSV.stringify([
            ["transaction_id", "risk_score", "isolation_score", "ml_threshold"],
            ...ml.map(({ t, score }) => [t.id, t.score, score, threshold]),
          ]),
        );
        break;
      case "cryptoDemo":
        match(Analytics.cryptoSample, "wallets.csv");
        break;
      case "cryptoCsv":
        api.download("wallets.csv", Analytics.cryptoSample);
        break;
      case "cancel":
        cancelAI();
        break;
      case "explain":
        aiAccount = v;
        chat = [];
        tab = "assistant";
        api.go("lab");
        break;
      case "case":
        createCase(v);
        break;
      case "proof":
        createCase(api.tx.get(v).from, v);
        break;
      case "create":
        createCase($("#newcase").value);
        break;
      case "pick":
        current = caseList[+v];
        draw();
        break;
      case "include":
        if (!api.marks.size)
          return api.notify(
            L(
              "Отметьте переводы закладкой в таблице.",
              "Кестеде аударымды белгілеңіз.",
              "Bookmark transfers in the table first.",
            ),
          );
        current.ids = [...new Set([...current.ids, ...api.marks])];
        persist();
        draw();
        break;
      case "remove":
        current.ids.splice(+v, 1);
        persist();
        draw();
        break;
      case "pdf":
      case "accountpdf":
        TracePDF(
          api,
          key === "pdf"
            ? current
            : {
                account: v,
                title: v,
                ids: api.acc.get(v).list.map((t) => t.id),
                note: "",
                status: 0,
              },
          L,
        ).catch((err) => {
          console.error(err);
          api.notify("PDF · " + err.message);
        });
        break;
    }
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-tool]");
    if (b) act(b.dataset.tool, b.dataset.value);
  });
  window.Studio = {
    routeCase: (id, ids, note) => {
      current = caseList.find(
        (c) => c.origin === "phone-demo" && c.account === id,
      );
      if (!current) {
        current = {
          account: id,
          title:
            L("Проверка перевода", "Аударымды тексеру", "Payment review") +
            " " +
            ids[0],
          ids: [...ids],
          note,
          status: 1,
          origin: "phone-demo",
        };
        caseList.unshift(current);
        persist();
      }
      tab = "cases";
      api.go("lab");
    },
    bankCase: createCase,
    setup,
    draw,
    page,
    ribbon,
    cleanup: () => {
      cleanup();
      if ($("#aiSend")?.disabled) cancelAI();
    },
    shortcuts: (id) =>
      `<div class="dbtns labshort">${tool("explain", L("ИИ-детектив", "ЖИ көмекшісі", "AI assistant"), id, "btn", "scan-eye")}${tool("case", L("В дело", "Іс ашу", "New case"), id, "btn", "folder-open")}${tool("accountpdf", "PDF", id, "btn", "file-down")}</div>`,
    proof: (id) =>
      tool(
        "proof",
        L("Создать дело", "Іс ашу", "Open case"),
        id,
        "btn wide",
        "folder-open",
      ),
  };
})();
