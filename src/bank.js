(function () {
  const R = BankRules,
    q = (s) => document.querySelector(s);
  const L = (ru, kk, en) => ({ kk, en })[document.documentElement.lang] || ru;
  let api, t, source, profiles, context, preview, active, demoAvailable;
  function setup(args, demo) {
    api = args;
    demoAvailable = demo;
    profiles = demo ? R.parse(R.example, args.tx) : new Map();
    source = demo ? "demo" : "";
    choose(profiles.keys().next().value || args.data.sorted[0].id);
  }
  function choose(id) {
    t = api.tx.get(id);
    context = profiles.get(id) || R.profile();
    active = profiles.has(id) ? source : "";
    preview = false;
  }
  const info = () => L("Нет данных", "Дерек жоқ", "Unknown");
  const regionName = (r) =>
    r
      ? new Intl.DisplayNames([document.documentElement.lang], {
          type: "region",
        }).of(r) +
        " · " +
        R.code(r)
      : info();
  const sourceName = () =>
    active === "demo"
      ? L("Учебный профиль", "Оқу профилі", "Sample profile")
      : active === "csv"
        ? L("Профиль из CSV", "CSV профилі", "CSV profile")
        : active === "manual"
          ? L("Введено вручную", "Қолмен енгізілді", "Manual input")
          : L("Без профиля", "Профиль жоқ", "No profile");
  const title = (a) =>
    a === "review"
      ? L(
          "Проверить до перевода",
          "Аударымға дейін тексеру",
          "Review before transfer",
        )
      : a === "confirm"
        ? L("Уточнить реквизиты", "Деректемелерді тексеру", "Confirm details")
        : L("Обычная проверка", "Қалыпты тексеру", "Routine check");
  function signals(r) {
    const days = (n) => (n === null ? info() : n + L(" дн.", " күн", " days"));
    const changes = [];
    if (context.issued !== null)
      changes.push(
        L("Возраст номера", "Нөмір жасы", "Number age") +
          " · " +
          days(context.issued),
      );
    if (context.linked !== null)
      changes.push(
        L("Привязка к счёту", "Шотқа қосылуы", "Linked to account") +
          " · " +
          days(context.linked),
      );
    if (context.swap !== null)
      changes.push(
        L("Замена SIM", "SIM ауыстыру", "SIM swap") +
          " · " +
          context.swap +
          L(" ч назад", " сағ бұрын", " h ago"),
      );
    return [
      [
        "user-round",
        r.newPayee,
        r.n
          ? r.prior
            ? L("Знакомый получатель", "Таныс алушы", "Known recipient")
            : L(
                "Первый перевод получателю",
                "Алушыға алғашқы аударым",
                "First payment to recipient",
              )
          : L(
              "Нет истории отправителя",
              "Жіберуші тарихы жоқ",
              "No sender history",
            ),
        L(
          "Прошлых переводов на этот счёт",
          "Осы шотқа бұрынғы аударымдар",
          "Previous payments to this account",
        ) +
          " · " +
          r.prior +
          " / " +
          r.n,
      ],
      [
        "trending-up",
        r.large,
        r.baseline
          ? r.large
            ? L(
                "Сумма выше обычной",
                "Сома әдеттегіден жоғары",
                "Unusual amount",
              )
            : L("Без резкого роста", "Күрт өсу жоқ", "No spike")
          : L(
              "Мало данных для сравнения",
              "Салыстыруға дерек аз",
              "Too little history",
            ),
        r.baseline
          ? L("Медиана", "Медиана", "Median") +
            " " +
            api.money(r.baseline) +
            " · " +
            L("сейчас", "қазір", "now") +
            " ×" +
            r.ratio.toLocaleString(document.documentElement.lang, {
              maximumFractionDigits: 1,
            })
          : L(
              "Нужно два предыдущих платежа",
              "Алдыңғы екі төлем қажет",
              "Two previous payments required",
            ),
      ],
      [
        "clock-3",
        r.swap || r.link || r.fresh,
        r.swap
          ? L("Недавняя замена SIM", "SIM жақында ауысты", "Recent SIM swap")
          : r.link
            ? L(
                "Новая привязка номера",
                "Нөмір жақында қосылды",
                "New phone link",
              )
            : r.fresh
              ? L(
                  "Недавно выданный номер",
                  "Жаңа нөмір",
                  "Recently issued number",
                )
              : L("История номера", "Нөмір тарихы", "Phone history"),
        changes.join("  /  ") || info(),
      ],
      [
        "map-pin",
        false,
        L("Зона нумерации", "Нөмірлеу аймағы", "Numbering region") +
          " · " +
          regionName(context.region),
        L(
          "Код не показывает местоположение и не повышает риск.",
          "Код орналасқан жерді көрсетпейді және тәуекелді арттырмайды.",
          "The code does not show location or raise risk.",
        ),
      ],
    ];
  }
  function narrative(r) {
    return [
      L("Демо банка", "Банк демосы", "Bank demo"),
      sourceName(),
      t.id,
      title(r.action),
      ...signals(r).map((x) => x[2] + " — " + x[3]),
    ].join(". ");
  }
  function draw() {
    const box = q("#bnview");
    const r = R.assess(t, api.data.sorted, context);
    const { icon, money, btn } = api;
    const options = [
      L("Новый номер", "Жаңа нөмір", "New number"),
      L("Знакомый получатель", "Таныс алушы", "Known recipient"),
      L("Замена SIM", "SIM ауыстыру", "SIM swap"),
    ];
    const button = (key, text, ico, css = "btn") =>
      `<button type="button" class="${css}" data-bank="${key}">${icon(ico, 17)}${text}</button>`;
    const pick = L("Изменить данные", "Деректерді өзгерту", "Edit details");
    const ordinary = r.action === "standard";
    const warn = L(
      "Проверьте получателя",
      "Алушыны тексеріңіз",
      "Check the recipient",
    );
    const advice = L(
      "Если вас торопят или просят перевести деньги на «безопасный счёт», остановитесь. Свяжитесь с банком через его приложение.",
      "Асықтырса немесе «қауіпсіз шотқа» аударуды сұраса, тоқтаңыз. Банкпен өз қолданбасы арқылы байланысыңыз.",
      "If someone is rushing you or asks you to use a ‘safe account’, stop. Contact the bank through its own app.",
    );
    const customer = ordinary
      ? L(
          "Сверьте сумму и получателя перед подтверждением. Проверка не гарантирует безопасность.",
          "Сома мен алушыны тексеріңіз. Тексеру қауіпсіздікке кепілдік бермейді.",
          "Review the amount and recipient. Checks cannot guarantee safety.",
        )
      : advice;
    const story =
      source === "demo"
        ? Object.keys(R.demo)
            .map(
              (id, i) =>
                `<button data-bank="${id}" aria-pressed="${t.id === id && active === "demo"}"><b>0${i + 1}</b> ${options[i]}</button>`,
            )
            .join("")
        : demoAvailable
          ? button(
              "restore",
              L("Вернуть примеры", "Мысалдарды қайтару", "Restore examples"),
              "rotate-ccw",
            )
          : "";
    box.innerHTML = `<div class="bnbar">${story}${button("settings", pick, "sliders-horizontal", "btn bnedit")}</div>
 <div class="bngrid">
 <section class="bnclient"><div class="bnline"><strong>${icon("landmark", 20)} TRACE Bank</strong><span>${L("Симулятор", "Симулятор", "Simulation")}</span></div>
 <div class="bnamount"><small>${L("Перевод на счёт", "Шотқа аудару", "Account transfer")} · ${t.to}</small><b>${money(t.amount)}</b><span>${t.from} ${icon("arrow-right", 16)} ${t.to}</span></div>
 <div class="bnnotice ${r.action}" aria-live="polite"><strong>${icon(ordinary ? "shield-check" : "shield-exclamation-point", 20)} ${preview ? (ordinary ? L("Проверка реквизитов", "Деректемелерді тексеру", "Confirm details") : warn) : L("Экран клиента", "Клиент экраны", "Customer screen")}</strong>
 <p>${preview ? customer : L("Какое сообщение увидит клиент перед подтверждением платежа?", "Төлемді растау алдында клиент қандай хабарлама көреді?", "What will the customer see before confirming?")}</p>
 ${button("preview", preview ? L("Назад к переводу", "Аударымға оралу", "Back to payment") : ordinary ? L("Показать подтверждение", "Растауды көрсету", "Show confirmation") : L("Показать предупреждение", "Ескертуді көрсету", "Show warning"), preview ? "arrow-left" : "eye", "btn wide")}</div>
 <small>${L("Демо. Деньги и уведомления не отправляются.", "Демо. Ақша мен хабарламалар жіберілмейді.", "Demo only. No transfers or notifications are sent.")}</small></section>
 <section class="panel bnanalysis" aria-live="polite"><div class="bnline"><strong>${L("Аналитик банка", "Банк талдаушысы", "Bank analyst")}</strong>${btn("transaction", null, t.id + " " + icon("arrow-up-right", 14), "link", t.id)}</div>
 <h2 class="${r.action}">${title(r.action)}</h2>
 <small>${sourceName()} · ${t.timestamp} · ${L("до операции", "операцияға дейін", "pre-transfer")}</small>
 <div class="bnfacts">${signals(r)
   .map(
     ([ico, flag, label, body]) =>
       `<div class="bnfact ${flag ? "attention" : ""}"><i>${icon(ico)}</i><div><b>${label}</b><small>${body}</small></div></div>`,
   )
   .join("")}</div>
 <div class="bnbuttons">${button("case", L("Открыть дело", "Іс ашу", "Open case"), "folder-open", "btn primary")}${button("export", L("Событие JSON", "JSON оқиғасы", "Event JSON"), "download")}</div>
 </section></div>
 <details class="panel bnrules"><summary>${L("Как работает проверка", "Тексеру қалай өтеді", "How the check works")}</summary><p>${L("Смотрим только на прошлые платежи отправителя. Первый получатель при наличии истории, сумма от 50 000 ₸ и от пяти медиан, а также свежие данные номера — три разных признака. Для ручной проверки нужны любые два. Сумма или телефон по отдельности дают подсказку сверить реквизиты.", "Жіберушінің тек бұрынғы төлемдері ескеріледі. Тарихы бар жаңа алушы, кемінде 50 000 ₸ және бес медиана, нөмірдегі жаңа өзгерістер — үш белгі. Екі белгі болса, қолмен тексеріледі. Сома не нөмір жеке болса, деректемелерді нақтылау ұсынылады.", "Only prior transfers are used. Three signals are a first payee with history, at least 50,000 ₸ and five times the median, and recent phone activity. Two trigger review. Amount or phone alone prompt confirmation.")}</p>
 <p>${L("Выдача менее 7 дней назад, привязка менее 3 дней назад и замена SIM менее 48 часов назад вместе дают один признак. Это учебные пороги. Даты задаются отдельно и не определяются по цифрам номера. Оценка всей выписки в results.csv не меняется.", "Нөмір 7 күннен жаңа, шотқа 3 күннен аз уақыт бұрын қосылған немесе SIM соңғы 48 сағатта ауысқан болса, бір белгі саналады. Бұл оқу шектері. Уақыт бөлек енгізіледі. results.csv өзгермейді.", "Number age under 7 days, link under 3 days or SIM swap under 48 hours count as a single signal. These are example thresholds. Dates are supplied separately and cannot be read from the digits. results.csv is unchanged.")}</p></details>`;
    box.onclick = (e) => {
      const key = e.target.closest("[data-bank]")?.dataset.bank;
      if (!key) return;
      if (key === "restore") {
        setup(api, true);
        return draw();
      }
      if (key === "settings") return edit();
      if (key === "case") return Studio.bankCase(t.to, t.id, narrative(r));
      if (key === "export")
        return api.download(
          "review-" + t.id + ".json",
          JSON.stringify(
            {
              simulation: true,
              transaction_id: t.id,
              as_of: t.timestamp,
              recipient: t.to,
              amount_kzt: t.amount,
              source: active || "unknown",
              context,
              signals: r,
              automatic_block: false,
            },
            null,
            2,
          ),
          "application/json",
        );
      if (key === "preview") preview = !preview;
      else if (Object.hasOwn(R.demo, key)) choose(key);
      draw();
      if (key === "preview")
        q('[data-bank="preview"]').focus({ preventScroll: true });
    };
  }

  function edit() {
    const days = L("дни", "күн", "days");
    const field = (id, name) =>
      `<label>${name}<input id="${id}" type="number" min="0" max="999999" placeholder="${info()}"></label>`;
    api.popup(
      L("Проверка номера", "Нөмірді тексеру", "Check number"),
      `<form id="bnform" autocomplete="off">
 <label>${L("Операция", "Операция", "Transaction")}<select id="bnid">${api.data.sorted.map((x) => `<option value="${x.id}" ${t.id === x.id ? "selected" : ""}>${x.id} · ${x.to} · ${api.money(x.amount)}</option>`).join("")}</select></label>
 <label>${L("Учебный номер получателя", "Алушының оқу нөмірі", "Test recipient number")}<input id="bnphone" type="tel" maxlength="29" placeholder="+1 202 555 0123"></label>
 <div class="bnregion" id="bnregion"></div>
 <small>${L("Только вымышленные данные. Из номера определяем лишь зону нумерации. Даты укажите отдельно, если они известны.", "Тек ойдан шығарылған деректер. Тек нөмірлеу аймағы анықталады. Белгілі күндерді бөлек енгізіңіз.", "Use fictional data. Only the numbering region is inferred. Supply dates separately if known.")}</small>
 <div class="bnfields">${field("issued", L("Возраст номера", "Нөмір жасы", "Number age") + ", " + days)}${field("linked", L("С привязки", "Қосылғаннан бері", "Since link") + ", " + days)}</div>
 ${field("swap", L("С замены SIM, часы", "SIM ауысқалы, сағат", "Hours since SIM swap"))}
 <div class="bnbuttons"><button class="btn primary">${L("Проверить", "Тексеру", "Check")}</button><button type="button" class="btn" id="bnclear">${L("Сбросить профиль", "Профильді тазарту", "Clear profile")}</button></div>
 <p id="bnerr" role="alert"></p></form>
 <details class="bnimport"><summary>${L("Загрузить профили из CSV", "CSV файлынан жүктеу", "Import profiles from CSV")}</summary>
 <p>${L("Одна строка на операцию. Код страны из двух букв, затем возраст номера и привязки в днях, давность замены SIM в часах. Неизвестные поля оставьте пустыми.", "Әр операцияға бір жол. Екі әріпті ел коды, нөмір мен байланыстың жасы күнмен, SIM ауысуы сағатпен. Белгісіз мәндер бос қалады.", "One row per transfer. Two-letter region code, number and link age in days, hours since SIM swap. Leave unknowns empty.")}</p>
 <button type="button" class="link" id="bnexample">${L("Скачать пример", "Мысалды жүктеу", "Download sample")}</button>
 <input id="bnfile" type="file" accept=".csv,text/csv"><div id="bncsvError" role="alert"></div></details>`,
    );
    const phone = q("#bnphone"),
      form = q("#bnform"),
      id = q("#bnid"),
      region = q("#bnregion");
    let selected = "",
      resetProfile = false;
    const error = (e) => {
      const [name, line] = e.message.split(" ");
      return (
        (line ? "#" + line + " · " : "") +
        (name === "phone"
          ? L(
              "Не удалось определить зону. Проверьте код с + и длину номера.",
              "Нөмір мен + кодын тексеріңіз.",
              "Check the + country code and number length.",
            )
          : name === "order"
            ? L(
                "Привязка и замена SIM не могут быть раньше выдачи номера.",
                "Байланыс пен SIM ауысуы нөмір берілгеннен ерте болмауы керек.",
                "Link or SIM swap predates the number.",
              )
            : L(
                "Проверьте поля, формат и ID операций по образцу.",
                "Бағандар мен ID мәндерін тексеріңіз.",
                "Check format and transaction IDs against the example.",
              ))
      );
    };
    function set(c) {
      phone.value = "";
      selected = c.region;
      resetProfile = Boolean(
        selected || c.issued != null || c.linked != null || c.swap != null,
      );
      region.textContent = regionName(selected);
      for (const key of ["issued", "linked", "swap"])
        q("#" + key).value = c[key] ?? "";
      q("#bnerr").textContent = "";
    }
    set(context);
    id.onchange = () => set(profiles.get(id.value) || R.profile());
    q("#bnclear").onclick = () => set(R.profile());
    phone.oninput = () => {
      if (!phone.value.trim()) {
        region.textContent = regionName(selected);

        return;
      }
      if (resetProfile) {
        selected = "";
        for (const key of ["issued", "linked", "swap"]) q("#" + key).value = "";
        resetProfile = false;
      }
      try {
        region.textContent = regionName(R.regionOf(phone.value));
      } catch {
        region.textContent = L(
          "Введите номер целиком",
          "Толық нөмірді енгізіңіз",
          "Enter a full number",
        );
      }
    };
    const done = () => {
      phone.value = "";
      preview = false;
      q("#modal").close();
      draw();
    };
    form.onsubmit = (e) => {
      e.preventDefault();
      try {
        const c = R.profile(
          phone.value.trim() ? R.regionOf(phone.value) : selected,
          q("#issued").value,
          q("#linked").value,
          q("#swap").value,
        );
        t = api.tx.get(id.value);
        context = c;
        active =
          JSON.stringify(c) === JSON.stringify(profiles.get(t.id))
            ? source
            : "manual";
        done();
      } catch (err) {
        q("#bnerr").textContent = error(err);
      }
    };
    q("#bnexample").onclick = () => api.download("profiles.csv", R.example);
    const file = q("#bnfile");
    file.onchange = async () => {
      const f = file.files[0];
      if (!f) return;
      try {
        if (f.size > 1024 * 1024) throw Error("csv");
        const set = R.parse(await f.text(), api.tx);
        if (!form.isConnected || !q("#modal").open) return;
        profiles = set;
        source = "csv";
        choose(profiles.keys().next().value);
        done();
      } catch (err) {
        q("#bncsvError").textContent = error(err);
        file.value = "";
      }
    };
    q("#modal").addEventListener(
      "close",
      () => {
        phone.value = "";
      },
      { once: true },
    );
  }
  window.Bank = { setup, choose, draw };
})();
