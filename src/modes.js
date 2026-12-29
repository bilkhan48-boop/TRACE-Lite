(() => {
  const $ = (s) => document.querySelector(s),
    T = (s) =>
      s.split("|")[
        { ru: 0, kk: 1, en: 2 }[document.documentElement.lang] || 0
      ] || s.split("|")[0];
  const S = Scenario;
  const sections = {
    client: ["phone", "sms", "profile"],
    home: ["home", "bank", "tx", "acc", "graph", "live", "lab"],
    jury: ["jury", "whatif", "builder"],
  };
  const tabs = {
    phone: ["smartphone", "Телефон|Телефон|Phone"],
    sms: ["message", "Проверка SMS|SMS тексеру|Check SMS"],
    profile: [
      "users-round",
      "Цифровой профиль|Цифрлық профиль|Digital profile",
    ],
    live: ["activity", "Лента|Таспа|Replay"],
    jury: ["flag", "Испытание|Сынақ|Challenge"],
    whatif: ["sliders-horizontal", "Что, если?|Егер…|What if?"],
    builder: ["workflow", "Конструктор|Құрастыру|Builder"],
  };
  const labels = {
    client: "Клиент|Клиент|Client",
    home: "Аналитик|Талдаушы|Analyst",
    jury: "Демо для жюри|Қазыларға|Jury demo",
  };
  const category = (key) =>
    Object.keys(sections).find((k) => sections[k].includes(key));
  let api,
    D,
    mainKey,
    phone = 0,
    quiz = 0,
    choice = null,
    wId,
    scenario,
    network,
    interval,
    liveN,
    liveStart,
    focusId,
    delay = 1400,
    activeSim,
    profileId,
    liveStop,
    mode = "split",
    smsText = "",
    smsSample = 0;
  const rail = (tab, nav, btn) => {
    const group = category(tab) || "home";
    const modes = Object.entries(labels)
      .map(([k, l]) =>
        btn(
          "nav",
          k === "home" ? "chart-column" : k === "jury" ? "play" : "smartphone",
          T(l),
          "mode-item",
          sections[k][0],
          group === k ? 'aria-current="page"' : "",
        ),
      )
      .join("");
    const bar = sections[group]
      .map((id) => {
        const [symbol, label] =
          tabs[id] || nav.find((n) => n[0] === id).slice(1);
        return btn(
          "nav",
          symbol,
          T(label),
          "navitem",
          id,
          id === tab ? 'aria-current="page"' : "",
        );
      })
      .join("");
    return [
      `<div class="mode-switch" role="group" aria-label="${T("Режим|Режим|Mode")}" data-raw>${modes}</div>`,
      `<div class="workbar"><nav class="wrap" aria-label="${T("Разделы|Бөлімдер|Sections")}">${bar}</nav></div>`,
    ];
  };
  function setup(args) {
    cleanup();
    api = args;
    D = api.data;
    phone = 0;
    quiz = 0;
    choice = null;
    liveStop = api.demo
      ? D.sorted.findIndex((t) => t.id === api.route.tx.at(-1).id) + 1
      : D.sorted.length;
    profileId = api.demo ? "ACC0223" : D.accounts[0].id;
    wId = api.demo
      ? "T000803"
      : D.transactions.reduce((a, b) => (a.score >= b.score ? a : b)).id;
    liveStart = api.demo
      ? D.sorted.findIndex((t) => t.id === "T000803") + 1
      : 1;
    liveN = liveStart;
    focusId = D.sorted[liveStart - 1].id;
    scenario = S.preset("split");
    mode = "split";
    smsText = "";
    smsSample = 0;
  }
  function stop() {
    clearInterval(interval);
    interval = null;
  }
  function cleanup() {
    stop();
    if (mainKey === "sms") {
      smsText = "";
      smsSample = 0;
    }
    network?.destroy();
    network = null;
    clearTimeout(activeSim);
  }
  const ic = (k, n = 18) => api.icon(k, n),
    e = (s) => api.esc(s),
    money = (x) => api.money(x);
  const action = (key, txt, ico = "", css = "btn", v = "") =>
    `<button type="button" class="${css}" data-m="${key}" data-v="${e(v)}">${ico ? ic(ico, 17) : ""}${T(txt)}</button>`;
  const go = (id, label, i = "", css = "btn") =>
    api.btn("nav", i, T(label), css, id);
  const tag = (t) => api.tag(t);
  const title = (h, lead, right = "") =>
    `<div class="mx-intro"><div><h1>${T(h)}</h1><p>${T(lead)}</p></div>${right}</div>`;
  const fact = (h, v) =>
    `<div class="mx-fact"><small>${T(h)}</small><b>${v}</b></div>`;
  const reason = (t) => e(api.label(t.reasons[0]));
  const badge = (s, kind = "") =>
    `<span class="mx-badge ${kind}">${T(s)}</span>`;
  const hint = (h, info, icon = "info") =>
    `<div class="mx-hint">${ic(icon, 19)}<div><b>${T(h)}</b><p>${T(info)}</p></div></div>`;
  const msgSamples = () => [
    T(
      "Срочно переведите деньги на безопасный счёт, иначе карту заблокируют.|Дереу ақшаны қауіпсіз шотқа аударыңыз, әйтпесе карта бұғатталады.|Urgently transfer money to a safe account or your card will be blocked.",
    ),
    T(
      "Для возврата введите код из SMS на https://pay.example|Ақшаны қайтару үшін кодты жіберіңіз https://pay.example|For a refund, enter the SMS code at https://pay.example",
    ),
    T(
      "Встречаемся у библиотеки в 15 часов.|Сағат 15-те кітапхана алдында кездесеміз.|Meet at the library at 3 pm.",
    ),
  ];
  const marker = {
    rush: [
      "Давление временем|Асықтыру|Urgency",
      "Вас торопят принять решение.|Шешімді тез қабылдауды талап етеді.|You are being rushed.",
    ],
    safe: [
      "«Безопасный счёт»|«Қауіпсіз шот»|“Safe account”",
      "Предлагают переместить деньги ради их защиты.|Қорғау үшін ақша аударуды сұрайды.|A transfer is requested to protect your money.",
    ],
    transfer: [
      "Просьба об оплате|Төлем сұрауы|Payment request",
      "Сверьте запрос с получателем отдельно.|Алушымен бөлек тексеріңіз.|Confirm the request with the recipient separately.",
    ],
    secret: [
      "Запрос кода или пароля|Код не құпиясөз сұрауы|Request for a code or password",
      "Не передавайте секретные данные.|Құпия деректерді бермеңіз.|Keep private codes to yourself.",
    ],
    threat: [
      "Угроза блокировки|Бұғаттау қаупі|Threat of blocking",
      "Сообщение пугает потерей доступа.|Қол жеткізуден айырумен қорқытады.|The message threatens loss of access.",
    ],
    link: [
      "Внешняя ссылка|Сыртқы сілтеме|External link",
      "Адрес обнаружен в тексте. Сайт не открывался.|Мәтінде сілтеме бар. Сайт ашылмады.|A URL was found. The site was not visited.",
    ],
  };
  function features(text) {
    const hits = S.inspect(text);
    return hits.length
      ? hits.map((k) => hint(marker[k][0], marker[k][1], "flag")).join("")
      : hint(
          "Явных фраз нет|Айқын белгі жоқ|No phrase matched",
          "Проверка по словам может пропустить обман. Отправитель неизвестен.|Сөздік ережелер алдауды өткізіп алуы мүмкін. Жіберуші белгісіз.|Keyword checks can miss scams. Sender identity is unknown.",
        );
  }
  function sms() {
    const samples = msgSamples();
    $("#mode").innerHTML =
      title(
        "Проверка сообщения|Хабарламаны тексеру|Check a message",
        "Анализ по фразам работает в браузере. Удалите личные данные и коды перед вставкой.|Талдау браузерде орындалады. Жеке деректер мен кодтарды өшіріңіз.|Local phrase matching. Remove private information and codes before pasting.",
      ) +
      `<div class="mx-grid"><form class="panel mx-card" id="smsForm"><div class="mx-chips">${["Перевод|Аударым|Transfer", "Код|Код|Code", "Обычное SMS|Жай SMS|Ordinary text"].map((s, i) => action("sample", s, "", "btn " + (i === smsSample ? "chosen" : ""), i)).join("")}</div>
  <label>${T("Текст сообщения|Хабарлама мәтіні|Message")}<textarea id="msgInput" maxlength="2000" rows="6" autocomplete="off" spellcheck="false" required>${e(smsSample < 0 ? smsText : samples[smsSample])}</textarea></label>
  <div class="mx-actions"><button class="btn primary">${ic("scan-eye")}${T("Проверить текст|Мәтінді тексеру|Check text")}</button>${action("clear", "Очистить|Тазалау|Clear")}</div></form>
  <article class="panel mx-card" aria-live="polite"><h2>${T("На что обратить внимание|Неге назар аудару керек|What to look for")}</h2><div id="smsFeedback"></div><p>${T("Не переходите по сомнительным ссылкам. Откройте приложение банка самостоятельно.|Күмәнді сілтемелерге өтпеңіз. Банк қолданбасын өзіңіз ашыңыз.|Avoid suspicious links. Open your banking app directly.")}</p></article></div>`;
    const input = $("#msgInput"),
      feedback = $("#smsFeedback");
    const check = () => {
      feedback.innerHTML = input.value.trim() ? features(input.value) : "—";
    };
    input.oninput = () => {
      smsSample = -1;
      smsText = input.value;
      feedback.textContent = "—";
      document
        .querySelectorAll(".mx-chips .chosen")
        .forEach((el) => el.classList.remove("chosen"));
    };
    $("#smsForm").onsubmit = (ev) => {
      ev.preventDefault();
      check();
    };
    check();
  }
  function phonePage() {
    const stages = [
      "Сообщение|Хабарлама|Message",
      "Перевод|Аударым|Transfer",
      "Предупреждение|Ескерту|Warning",
      "Расследование|Тергеу|Investigation",
    ];
    const stage = Math.min(phone, 3),
      t = api.tx.get("T000803"),
      route = api.route;
    const r = BankRules.assess(t, D.sorted, BankRules.demo[t.id]);
    const amount = money(t.amount),
      payee = t.to;
    const restart = action(
      "restart",
      "Сначала|Басынан|Restart",
      "rotate-ccw",
      "link",
    );
    const body = [
      `<div class="mx-avatar">?</div><h3>${T("Новый отправитель|Жаңа жіберуші|Unknown sender")}</h3><div class="mx-bubble">${msgSamples()[0]}</div>` +
        action(
          "advance",
          "Открыть учебный перевод|Оқу аударымын ашу|Open test payment",
          "arrow-right",
          "btn primary",
        ) +
        go("sms", "Разобрать SMS|SMS талдау|Inspect SMS", "", "link"),
      `<div class="mx-avatar">${ic("arrow-up-right", 26)}</div><h3>${T("Получатель|Алушы|Payee")} · ${payee}</h3><strong class="mx-money">${amount}</strong><p>${T("Первый перевод на этот счёт|Осы шотқа алғашқы аударым|First payment to this account")}</p>` +
        action(
          "advance",
          "Проверить перевод|Төлемді тексеру|Check transfer",
          "shield-check",
          "btn primary",
        ) +
        action("cancel", "Отменить|Болдырмау|Cancel", "", "link"),
      `<div class="mx-avatar danger">${ic("shield-exclamation-point", 30)}</div><h3>${T("Возможен обман|Алаяқтық қаупі|Possible scam")}</h3><p>${T("Вас просят перевести деньги на «безопасный счёт»? Остановитесь и свяжитесь с банком через приложение.|«Қауіпсіз шотқа» ақша аударуды сұрады ма? Тоқтап, банкке қолданба арқылы хабарласыңыз.|Asked to use a “safe account”? Stop and contact the bank via its app.")}</p>` +
        action(
          "cancel",
          "Отменить перевод|Аударымды тоқтату|Cancel transfer",
          "",
          "btn primary",
        ) +
        action(
          "advance",
          "Продолжить симуляцию|Симуляцияны жалғастыру|Continue simulation",
          "arrow-right",
          "link",
        ),
      `<div class="mx-avatar">${ic("network", 26)}</div><h3>${T("Через 47 минут|47 минуттан кейін|47 minutes later")}</h3><strong class="mx-money">${money(route.exit)}</strong><p>${T("Три ветви сошлись у ACC0137.|Үш тармақ ACC0137 шотында тоғысты.|Three paths converge at ACC0137.")}</p>` +
        action(
          "follow",
          "Смотреть движение|Қозғалысты көру|Watch transfers",
          "play",
          "btn primary",
        ) +
        action("case", "Открыть дело|Іс ашу|Open case", "folder-open", "link"),
      `<div class="mx-avatar">${ic("circle-check", 30)}</div><h3>${T("Перевод отменён|Аударым тоқтатылды|Transfer cancelled")}</h3><p>${T("Сценарий остановлен. Деньги остались у отправителя.|Сценарий тоқтады. Ақша жіберушіде қалды.|Scenario stopped. The sender kept the money.")}</p>` +
        action(
          "restart",
          "Повторить|Қайталау|Try again",
          "rotate-ccw",
          "btn primary",
        ) +
        action(
          "outcome",
          "А если продолжить?|Жалғастырсақ ше?|What if I continue?",
          "",
          "link",
        ),
    ];
    let notes = [
      features(msgSamples()[0]),
      hint(
        "Первый получатель|Жаңа алушы|New payee",
        t.from + " → " + payee,
        "users-round",
      ) +
        hint(
          "Медиана прошлых платежей|Алдыңғы төлемдер медианасы|Previous median",
          money(r.baseline),
          "chart-column",
        ),
      hint(
        "Сумма выше обычной|Сома әдеттегіден жоғары|Amount spike",
        amount + " / " + money(r.baseline) + " ≈ ×" + Math.round(r.ratio),
        "trending-up",
      ) +
        hint(
          "Учебный профиль|Оқу профилі|Simulated profile",
          "Привязка номера вчера. Код +44 не влияет на оценку.|Нөмір кеше тіркелді. +44 коды әсер етпейді.|Phone linked yesterday. +44 has no risk weight.",
          "clock-3",
        ),
      hint(
        "Разделение и повторный сбор|Бөлу және қайта жинау|Split and merge",
        "Из семи строк CSV восстанавливаем маршрут. У получателя сошлось 94,1% исходной суммы.|CSV файлындағы жеті жол бойынша бағыт анықталды. Алушыға 94,1% жетті.|Seven CSV rows reveal the path. The recipient got 94.1% of the initial amount.",
        "git-fork",
      ) + action("route", "Открыть граф|Графты ашу|Open network", "network"),
      hint(
        "Решение клиента|Клиент шешімі|Customer decision",
        "Отмена смоделирована. Историческая выписка не меняется.|Бұл симуляция. Үзінді өзгермейді.|Cancellation is simulated. Statement unchanged.",
        "shield-check",
      ),
    ];
    $("#mode").innerHTML =
      title(
        "Защита клиента|Клиентті қорғау|Customer protection",
        "Учебный телефон. Реальные платежи и SMS не отправляются.|Оқу телефоны. Нақты төлемдер мен SMS жіберілмейді.|Test phone. No real payments or texts are sent.",
        restart,
      ) +
      `<div class="mx-theatre"><div class="mx-device"><div class="mx-phone"><div class="mx-status">13:14 <i></i>${ic("activity", 17)}</div><div class="mx-appname">${ic("landmark", 18)} TRACE Bank</div><div class="mx-screen">${body[phone]}</div><div class="mx-swipe"></div></div></div>
   <section class="mx-coach"><div class="mx-steps">${stages.map((s, i) => `<span class="${i <= stage ? "on" : ""}"></span>`).join("")}</div><small>0${stage + 1} / 04</small><h2>${T(phone === 4 ? "Отмена|Тоқтату|Cancelled" : stages[stage])}</h2>${notes[phone]}${phone === 2 ? go("profile", "Профиль получателя|Алушы профилі|Recipient profile", "users-round", "link") : ""}</section></div>`;
  }

  const devices = {
    ACC0223: ["T000803", "Android 14", "192.0.2.31", "2026-11-24"],
    ACC0145: ["T000633", "iOS 18", "198.51.100.42", "2025-12-01"],
    ACC0200: ["T000921", "Android 15", "203.0.113.65", "2026-11-28"],
  };
  function profile() {
    const a = api.acc.get(profileId),
      seed = api.demo ? devices[a.id] : null,
      phoneData = seed ? BankRules.demo[seed[0]] : null;
    const items = [...a.list].sort((a, b) => b.time - a.time),
      places = [...new Set(items.map((t) => t.city))];
    const missing = T("Нет данных|Дерек жоқ|Unknown");
    const ids = [
      ...new Set([
        ...(api.demo ? Object.keys(devices) : []),
        ...D.accounts.map((x) => x.id),
      ]),
    ];
    const days = (n) => (n == null ? missing : n + T(" дн.| күн| days"));
    $("#mode").innerHTML =
      title(
        "Цифровой профиль|Цифрлық профиль|Digital profile",
        "Операции взяты из выписки. Устройства, IP и сведения о SIM вымышлены и не влияют на баллы.|Операциялар үзіндіден алынған. Құрылғы, IP және SIM деректері ойдан шығарылған, балға әсер етпейді.|Statement activity plus fictional device, IP and SIM examples. They do not change scores.",
        `<label class="mx-inline">${T("Счёт|Шот|Account")}<select id="mxAccount">${ids.map((id) => `<option ${id === a.id ? "selected" : ""}>${id}</option>`).join("")}</select></label>`,
      ) +
      `<div class="mx-grid"><section class="panel mx-card"><div class="mx-row"><h2>${a.id}</h2>${tag(a)}</div><div class="mx-facts">${fact("Получено|Кіріс|Received", money(a.income))}${fact("Отправлено|Шығыс|Sent", money(a.expense))}${fact("Контрагенты|Серіктестер|Peers", a.partners)}${fact("Операции|Операциялар|Payments", items.length)}</div>
   ${hint("Города операций|Операция қалалары|Transaction locations", places.map((x) => e(x).replaceAll("|", " / ")).join(" · "), "map-pin")}
   <p>${T("Город платежа не указывает местонахождение владельца.|Төлем қаласы иесінің орнын көрсетпейді.|Transaction city does not locate the owner.")}</p>
   ${api.btn("center", "network", T("Посмотреть связи|Байланыстар|View network"), "btn", a.id)}
   </section><section class="panel mx-card"><div class="mx-row"><h2>${T("Устройство и связь|Құрылғы және байланыс|Device and phone")}</h2>${badge("Учебные данные|Оқу деректері|Synthetic")}</div>
   ${seed ? `<p>${T("Профиль на момент|Профиль уақыты|Snapshot for")} ${seed[0]}</p><div class="mx-facts">${fact("Устройство|Құрылғы|Device", seed[1])}${fact("IP", seed[2])}${fact("Первый вход с устройства|Алғашқы кіру|First device login", seed[3])}${fact("Возраст номера|Нөмір жасы|Number age", days(phoneData.issued))}${fact("С привязки|Қосылғалы|Since link", days(phoneData.linked))}${fact("Замена SIM|SIM ауысуы|SIM change", phoneData.swap === null ? missing : phoneData.swap + T(" ч назад| сағ бұрын| h ago"))}</div>${action("bank", "Проверка в банке|Банкте тексеру|Bank check", "landmark", "btn", seed[0])}` : hint("Нет дополнительных данных|Қосымша дерек жоқ|No extra data", "Учебные примеры доступны для ACC0223, ACC0145 и ACC0200 в демовыписке.|Демо шоттары ACC0223, ACC0145, ACC0200.|Demo profiles exist only for ACC0223, ACC0145 and ACC0200.")}</section></div>
   <section class="panel mx-card mx-gap"><h2>${T("Последние операции|Соңғы операциялар|Recent activity")}</h2>${items
     .slice(0, 6)
     .map((t) =>
       api.btn(
         "transaction",
         null,
         `<span>${t.id}<small>${t.timestamp} · ${e(t.city)}</small></span><b>${t.to === a.id ? "+" : "−"}${money(t.amount)}</b>${tag(t)}`,
         "entry",
         t.id,
       ),
     )
     .join(
       "",
     )}${api.btn("allTx", null, T("Все операции|Барлығы|All activity"), "link", a.id)}</section>`;
    $("#mxAccount").onchange = (ev) => {
      profileId = ev.target.value;
      profile();
    };
  }
  function jury() {
    const rounds = [
      ["T000277", "T000803", "T000633"],
      ["T000181", "T000178", "T000802"],
      ["T000801", "T000802", "T000921"],
    ];
    const options = rounds[quiz].map((id) => api.tx.get(id)),
      best = options.reduce((a, b) => (a.score > b.score ? a : b));
    const chosen = choice && api.tx.get(choice),
      done = Boolean(choice);
    $("#mode").innerHTML =
      title(
        "Какой перевод проверите первым?|Қай аударымды алдымен тексересіз?|Which payment would you review first?",
        "Выберите один из трёх платежей. Затем сравните свой выбор с оценкой TRACE по всей выписке.|Үш төлемнен біреуін таңдаңыз. Кейін оны TRACE бағасымен салыстырыңыз.|Pick one of three payments, then compare with TRACE using the full statement.",
        api.btn(
          "story",
          "play",
          T("Показать за 32 секунды|32 секундта көрсету|32-second tour"),
          "btn primary",
        ),
      ) +
      `<div class="mx-quizhead">${badge(T("Раунд|Раунд|Round") + " " + (quiz + 1) + " / 3")}<span>${T("Данные вымышлены|Деректер ойдан шығарылған|Fictional data")}</span></div>
   <div class="mx-cards">${options
     .map(
       (
         t,
         i,
       ) => `<button type="button" data-m="pick" data-v="${t.id}" class="panel mx-choice ${done && best === t ? "best" : ""} ${choice === t.id ? "picked" : ""}" ${done ? "disabled" : ""}>
   <span class="mx-row"><i>${"ABC"[i]}</i>${done ? tag(t) : t.id}</span><b>${money(t.amount)}</b><span>${t.from} → ${t.to}</span><small>${e(t.city)} · ${t.timestamp.slice(0, 10).split("-").reverse().join(".") + " " + t.timestamp.slice(11, 16)} · ${e(t.channel)}</small>
   <span class="mx-pick">${done ? (choice === t.id ? T("Ваш выбор|Сіздің таңдауыңыз|Your pick") + " · " : "") + t.id : T("Проверить|Тексеру|Choose") + ic("arrow-right", 16)}</span></button>`,
     )
     .join("")}</div>
   <div aria-live="polite" id="mx-answer">${
     done
       ? `<section class="panel mx-card mx-gap"><div class="mx-row"><h2>${T(choice === best.id ? "Вы выбрали тот же платёж, что и TRACE|Таңдауыңыз TRACE-пен сәйкес|You and TRACE agree" : "TRACE выделил другой перевод|TRACE басқа аударымды таңдады|TRACE prioritised another payment")}</h2>${badge(best.id + " · " + best.score + "/100")}</div>
   <p>${reason(best)}</p>${chosen !== best ? `<p>${chosen.id} · ${chosen.score}/100 · ${reason(chosen)}</p>` : ""}
   <p>${T("Сравнение с правилами. Подтверждённой разметки жюри нет.|Ережемен салыстыру. Қазылардың белгілеуі жоқ.|This compares rule scores. Jury labels are unavailable.")}</p>
   <div class="mx-actions">${action("nextQuiz", quiz === 2 ? "Заново|Қайта|Restart" : "Следующий раунд|Келесі раунд|Next round", "arrow-right", "btn primary")}${api.btn("transaction", "eye", T("Проверить причины|Себептері|See reasons"), "btn", best.id)}${action("what", "Изменить условия|Шарттарды өзгерту|Change conditions", "sliders-horizontal", "btn", best.id)}</div></section>`
       : `<div class="mx-gap">${hint("Подсказка|Кеңес|Hint", "Самый крупный перевод не всегда получает высший балл. Важны и последующие операции.|Ең үлкен төлем әрқашан қауіпті емес. Келесі операциялар да маңызды.|The largest amount may not rank first. Later transfers matter too.", "eye")}</div>`
   }</div>
   <div class="mx-actions mx-gap">${action("startphone", "Начать с SMS|SMS-тен бастау|Start with SMS", "smartphone")}${action("follow", "Запустить ленту|Таспаны қосу|Play feed", "activity")}${go("builder", "Собрать свою схему|Сызба құру|Build a scenario", "workflow")}</div>`;
  }
  function what() {
    const t = api.tx.get(wId);
    $("#mode").innerHTML =
      title(
        "Что, если изменить перевод?|Аударымды өзгертсек ше?|What if a payment changed?",
        "Пересчитываем всю выписку на копии. Оригинал и results.csv остаются прежними.|Есеп көшірмеде орындалады. Бастапқы деректер өзгермейді.|Recalculates a copy of the full statement. Original scores and results.csv stay intact.",
      ) +
      `<div class="mx-grid"><form class="panel mx-card" id="wf"><label>${T("Операция|Операция|Payment")}<select id="wid">${D.sorted.map((x) => `<option value="${x.id}" ${x.id === t.id ? "selected" : ""}>${x.id} · ${money(x.amount)}</option>`).join("")}</select></label>
  <label>${T("Сумма, ₸|Сома, ₸|Amount, ₸")}<input id="wamt" type="number" step="0.01" min="0.01" max="1000000000000" required value="${t.amount}"></label>
  <label>${T("Получатель|Алушы|Recipient")}<select id="wto">${D.accounts
    .filter((a) => a.id !== t.from || a.id === t.to)
    .map((a) => `<option ${a.id === t.to ? "selected" : ""}>${a.id}</option>`)
    .join("")}</select></label>
  <label>${T("Сдвиг времени, мин|Уақыт айырмасы, мин|Time shift, min")}<input id="wmin" type="number" required min="-1440" max="1440" step="1" value="0"></label>
  <div class="mx-actions">${action("later", "+3 часа|+3 сағат|+3 hours", "clock-3")}${action("halve", "½ " + T("суммы|сома|amount"))}${action("restore", "Сбросить|Қалпына келтіру|Reset", "rotate-ccw", "link")}</div></form>
  <article class="panel mx-card" id="wresult" aria-live="polite"></article></div>`;
    $("#wid").onchange = (ev) => {
      wId = ev.target.value;
      clearTimeout(activeSim);
      what();
    };
    $("#wf").oninput = () => {
      clearTimeout(activeSim);
      activeSim = setTimeout(calc, 160);
    };
    $("#wf").onsubmit = (ev) => {
      ev.preventDefault();
      calc();
    };
    calc();
  }
  function calc() {
    if (!$("#wf")) return;
    const el = $("#wresult");
    if (!$("#wf").checkValidity()) {
      el.textContent = T(
        "Проверьте сумму и сдвиг от −1440 до 1440 минут.|Сома мен уақытты тексеріңіз (±1440 минут).|Check the amount and time (±1440 minutes).",
      );
      return;
    }
    const {
      original: a,
      updated: b,
      chains,
    } = S.compare(D.sorted, wId, {
      amount: +$("#wamt").value,
      minutes: +$("#wmin").value,
      to: $("#wto").value,
    });
    const delta = b.score - a.score;
    el.innerHTML = `<div class="mx-row"><h2>${T("Изменение риска|Тәуекел өзгерісі|Risk change")}</h2>${badge((delta > 0 ? "+" : "") + delta + " / 100")}</div>
  ${[a, b].map((x, i) => `<div class="mx-score"><div class="mx-row"><strong>${T(i ? "Сценарий|Сценарий|Scenario" : "Исходный платёж|Бастапқы|Original")}</strong>${tag(x)}</div><div class="mx-meter"><i style="width:${x.score}%"></i></div><small>${money(x.amount)} · ${x.to} · ${x.timestamp}</small><p>${reason(x)}</p></div>`).join("")}
  ${hint("Маршрутов с этой операцией|Операция бар бағыттар|Routes containing payment", D.chains.filter((c) => c.tx.some((x) => x.id === a.id)).length + " → " + chains, "network")}
  ${api.btn("transaction", null, T("Проверить исходную строку|Бастапқы жол|Open original"), "link", a.id)}`;
  }

  function builder() {
    const names = {
      split: "Три ветви|Үш тармақ|Three branches",
      line: "Цепочка|Тізбек|Chain",
      loop: "Цикл|Цикл|Loop",
      custom: "С нуля|Жаңадан|Blank",
    };
    const columns = [
      "Откуда|Кімнен|From",
      "Куда|Кімге|To",
      "Сумма, ₸|Сома, ₸|Amount, ₸",
      "Минуты|Минут|Minutes",
    ];
    const field = (x, k, i, j) => {
      const attrs = `data-field="${k}" data-index="${i}" aria-label="${T(columns[j])} ${i + 1}"`;
      if (j < 2)
        return `<select ${attrs}>${Array.from({ length: 8 }, (_, n) => `<option value="${n}" ${x[k] === n ? "selected" : ""}>N${n}</option>`).join("")}</select>`;
      return `<input ${attrs} type="number" step="1" required min="${j === 2 ? 1 : 0}" max="${j === 2 ? 1000000000 : 1440}" value="${x[k] ?? ""}">`;
    };
    $("#mode").innerHTML =
      title(
        "Конструктор переводов|Аударым конструкторы|Transfer builder",
        "Режим мошенника для учебной игры. Соберите схему на вымышленных счетах и проверьте, что обнаружит TRACE.|Оқу ойыны. Ойдан шығарылған шоттар арасында бағыт құрып, TRACE арқылы тексеріңіз.|Sandbox game. Assemble a fictional network to see what TRACE detects.",
      ) +
      `<div class="mx-build"><section class="panel mx-card"><div class="mx-chips">${Object.entries(
        names,
      )
        .map(([key, label]) =>
          action(
            "preset",
            label,
            "",
            "btn " + (mode === key ? "chosen" : ""),
            key,
          ),
        )
        .join("")}</div>
  <p>${T("Время в минутах с начала сценария. До 10 переводов между 8 счетами.|Басталғаннан бергі минуттар. 8 шот арасында 10 аударымға дейін.|Minutes since the start. Up to 10 payments between 8 accounts.")}</p>
  <form id="mx-editor"><div class="mx-editline mx-labels">${columns.map((c) => `<span>${T(c)}</span>`).join("")}</div>
  ${scenario.map((x, i) => `<div class="mx-editline">${["from", "to", "amount", "minute"].map((k, j) => field(x, k, i, j)).join("")}<button type="button" data-m="del" data-v="${i}" aria-label="${T("Удалить|Жою|Remove")} ${i + 1}" ${scenario.length === 1 ? "disabled" : ""}>${ic("x", 16)}</button></div>`).join("")}
  <div class="mx-actions">${scenario.length < 10 ? action("add", "Ещё перевод|Қосу|Add payment", "plus") : ""}<button class="btn primary">${ic("play")}${T("Проверить схему|Тексеру|Run check")}</button></div></form>
  <div role="alert" class="mx-error" id="editError"></div></section><section class="panel mx-card"><div id="buildResult"></div><div class="mx-net" id="mxGraph"></div><div id="buildDetail"></div></section></div>`;
    $("#mx-editor").oninput = (ev) => {
      const { field, index } = ev.target.dataset;
      if (!field) return;
      scenario[+index][field] =
        ev.target.value === "" ? null : Number(ev.target.value);
      clearTimeout(activeSim);
      activeSim = setTimeout(buildRun, 340);
    };
    $("#mx-editor").onsubmit = (ev) => {
      ev.preventDefault();
      clearTimeout(activeSim);
      buildRun();
    };
    buildRun();
  }
  function buildRun() {
    if (!$("#mx-editor")) return;
    network?.destroy();
    network = null;
    let r;
    const box = $("#buildResult"),
      detail = $("#buildDetail");
    $("#editError").textContent = "";
    try {
      r = S.build(scenario);
    } catch (err) {
      $("#editError").textContent =
        T("Проверьте строку|Жолды тексеріңіз|Check row") +
        " " +
        err.message +
        ". " +
        T(
          "Нужны разные счета, целая сумма и время 0–1440 мин.|Шоттар бөлек, сома бүтін, уақыт 0–1440 болсын.|Use different accounts, whole amounts and 0–1440 minutes.",
        );
      box.textContent = detail.textContent = "";
      $("#mxGraph").replaceChildren();
      return;
    }
    const best = r.sorted.reduce((a, b) => (a.score >= b.score ? a : b));
    box.innerHTML = `<div class="mx-row"><h2>${r.chains.length ? e(api.label(TraceEngine.names[r.chains[0].kind])) : T("Маршрут не выявлен|Бағыт анықталмады|No route detected")}</h2>${action("sim-export", "CSV", "download", "link")}</div><p>${T("Высокий риск|Жоғары тәуекел|High risk")} · ${r.sorted.filter((t) => t.score >= 70).length} / ${r.sorted.length}</p>`;
    const select = (t) => {
      if (t)
        detail.innerHTML = `<div class="mx-row"><b>${t.id} · ${money(t.amount)}</b>${tag(t)}</div><p>${reason(t)}</p>`;
    };
    network = TraceNetwork.mount($("#mxGraph"), {
      data: r,
      chain: r.sorted,
      root: r.sorted[0].from,
      onAccount: (id) =>
        select(r.sorted.find((t) => t.from === id || t.to === id)),
      onEdge: (id) => select(r.sorted.find((t) => t.id === id)),
    });
    select(best);
  }
  function live() {
    const n = D.sorted.length;
    $("#mode").innerHTML =
      title(
        "Лента переводов|Аударым таспасы|Transfer feed",
        "Ускоренное воспроизведение выписки. На каждом шаге видны только уже поступившие операции.|Үзінді жеделдетіліп көрсетіледі. Тек түскен операциялар есептеледі.|Accelerated statement replay. Only payments received so far count.",
        badge("Симуляция|Симуляция|Simulation"),
      ) +
      `<section class="panel mx-transport"><div class="mx-actions"><button class="btn primary" id="feedToggle" data-m="toggle"></button>
  ${action("step", "Шаг|Қадам|Step", "chevron-right")}${action("resetFeed", "К началу|Басына|Start", "rotate-ccw")}
  ${api.demo ? action("jump", "К 900 000 ₸|900 000 ₸|900,000 ₸", "focus", "btn") : ""}
  <select id="mxSpeed" aria-label="${T("Скорость|Жылдамдық|Speed")}">${[2800, 1400, 700, 350].map((v, i) => `<option value="${v}" ${v === delay ? "selected" : ""}>${[0.5, 1, 2, 4][i]}×</option>`).join("")}</select><b id="feedCount"></b></div>
  <input type="range" min="1" max="${n}" value="${liveN}" id="mxTime" aria-label="${T("Номер операции|Операция нөмірі|Payment number")}"></section>
  <div id="mxPulse" aria-live="polite"></div><div class="mx-grid mx-gap"><div class="panel mx-card"><div class="mx-row"><h2>${T("Последние платежи|Соңғы төлемдер|Latest payments")}</h2><small id="feedClock"></small></div><div id="feed"></div></div><aside class="panel mx-card" id="feedBreakdown"></aside></div>`;
    $("#mxSpeed").onchange = (ev) => {
      delay = +ev.target.value;
      if (interval) playLive();
    };
    $("#mxTime").oninput = (ev) => {
      stop();
      liveN = +ev.target.value;
      clearTimeout(activeSim);
      activeSim = setTimeout(paintFeed, 85);
    };
    paintFeed();
  }
  function paintFeed() {
    if (!$("#feed")) return;
    const r = S.prefix(D.sorted, liveN),
      current = r.sorted.at(-1),
      tracking = r.sorted.find((t) => t.id === focusId) || current;
    const route = r.chains.find((c) => c.tx.some((t) => t.id === tracking.id)),
      interesting = route?.tx || [tracking];
    $("#mxTime").value = liveN;
    $("#feedCount").textContent = liveN + " / " + D.sorted.length;
    $("#feedClock").textContent = current.timestamp;
    const ready =
      api.demo && route?.kind === "split" && tracking.id === "T000803";
    $("#mxPulse").innerHTML = ready
      ? '<div class="mx-pulse">' +
        ic("network") +
        "<b>" +
        T("Три ветви сошлись|Үш тармақ тоғысты|Three paths converged") +
        " · " +
        money(route.exit) +
        "</b>" +
        action(
          "case",
          "Открыть дело|Іс ашу|Open case",
          "folder-open",
          "btn primary",
        ) +
        "</div>"
      : "";

    $("#feed").innerHTML = r.sorted
      .slice(-7)
      .reverse()
      .map(
        (t) =>
          `<button data-m="track" data-v="${t.id}" class="mx-feed ${t.id === tracking.id ? "tracked" : ""}"><span><b>${t.id}</b> <small>${t.timestamp.slice(11)}</small><small>${t.from} → ${t.to}</small></span><b>${money(t.amount)}</b>${tag(t)}</button>`,
      )
      .join("");
    $("#feedBreakdown").innerHTML =
      `<div class="mx-row"><h2>${T("Наблюдаем|Бақылау|Tracking")} · ${tracking.id}</h2>${tag(tracking)}</div><p>${reason(tracking)}</p>
   <div class="mx-facts">${fact("Высокий риск|Жоғары тәуекел|High risk", r.sorted.filter((t) => t.score >= 70).length)}${fact("Маршруты|Бағыттар|Routes", r.chains.length)}</div>
   ${route ? hint(e(api.label(TraceEngine.names[route.kind])), e(api.label(route.summary)), "network") : hint("Наблюдение|Бақылау|Tracking", "Выберите платёж в ленте. Его балл может меняться по мере появления новых данных.|Таспадан төлем таңдаңыз. Жаңа деректер балды өзгертеді.|Select a payment to follow. Its score can change as new rows arrive.")}
   <div class="mx-log">${interesting.map((t) => `<div><b>${t.id}</b> ${t.from} → ${t.to} <strong>${money(t.amount)}</strong></div>`).join("")}</div>
   <div class="mx-actions">${ready ? action("route", "Открыть граф|Графты ашу|View graph", "network", "btn") : ""}${action("inspect", "Вся история|Толық тарих|Full statement", "eye", "btn", tracking.id)}</div>`;
    if (liveN === D.sorted.length) stop();
    $("#mode [data-m=step]").disabled = liveN === D.sorted.length;
    $("#feedToggle").disabled = D.sorted.length === 1;
    $("#feedToggle").innerHTML =
      ic(interval ? "pause" : "play") +
      T(
        interval
          ? "Пауза|Үзіліс|Pause"
          : liveN === D.sorted.length
            ? "Повторить|Қайталау|Replay"
            : "Запустить|Бастау|Play",
      );
  }
  function playLive() {
    stop();
    if (liveN === D.sorted.length) {
      liveN = liveStart === liveN ? 1 : liveStart;
      focusId = D.sorted[liveN - 1].id;
    }
    interval = setInterval(() => {
      if (document.hidden || !$("#feed") || liveN >= D.sorted.length) {
        stop();
        paintFeed();
        return;
      }
      liveN++;
      if (api.demo && liveN === liveStop && focusId === "T000803") stop();
      paintFeed();
    }, delay);
    paintFeed();
  }
  function openCase() {
    if (!api.route) return;
    const note = T(
      "Учебная проверка. Сверить связь трёх ветвей и получателя ACC0137. Доля исходной суммы 94,1%.|Оқу тексеруі. Үш тармақ пен ACC0137 арасындағы байланысты тексеру. Үлес 94,1%.|Simulation. Review three branches leading to ACC0137, retaining 94.1%.",
    );
    Studio.routeCase(
      api.route.tx[0].to,
      api.route.tx.map((x) => x.id),
      note,
    );
  }
  function draw(key) {
    mainKey = key;
    $("#main").innerHTML = '<div id="mode" data-raw></div>';
    if (!api.demo && ["jury", "phone"].includes(key)) {
      $("#mode").innerHTML =
        title(
          tabs[key][1],
          "Здесь используется выписка организаторов. Сейчас открыт другой файл.|Бұл бөлімге демо үзінді керек. Басқа файл ашық.|This activity uses the original demo. A different file is open.",
        ) +
        `<section class="panel mx-card"><p>${T("Переход заменит текущую выписку в браузере. Исходный файл останется на устройстве.|Демо ағымдағы үзіндіні ауыстырады. Файл құрылғыда қалады.|Switching replaces the statement in this tab. The source file stays on your device.")}</p><div class="mx-actions">${action("useDemo", "Открыть демо|Демоны ашу|Load demo", "play", "btn primary")}${go("home", "К выписке|Үзіндіге|Back to statement")}</div></section>`;
      return;
    }
    ({ phone: phonePage, sms, profile, jury, whatif: what, live, builder })[
      key
    ]();
  }
  function act(key, v) {
    switch (key) {
      case "useDemo":
        api.demoLoad(mainKey);
        break;
      case "startphone":
        phone = 0;
        api.go("phone");
        break;
      case "advance":
        phone = Math.min(3, phone + 1);
        if (phone === 2) profileId = "ACC0223";
        phonePage();
        break;
      case "cancel":
        phone = 4;
        phonePage();
        break;
      case "restart":
        phone = 0;
        phonePage();
        break;
      case "outcome":
        phone = 3;
        phonePage();
        break;
      case "sample":
        smsSample = +v;
        smsText = "";
        sms();
        break;
      case "clear":
        smsSample = -1;
        smsText = "";
        sms();
        $("#msgInput").focus();
        break;
      case "route":
        api.routeOpen();
        break;
      case "case":
        stop();
        openCase();
        break;
      case "bank":
        Bank.choose(v);
        api.go("bank");
        break;
      case "profile":
        profileId = v;
        api.go("profile");
        break;
      case "pick":
        choice = v;
        jury();
        $("#mx-answer").scrollIntoView({ block: "nearest" });
        break;
      case "nextQuiz":
        quiz = (quiz + 1) % 3;
        choice = null;
        jury();
        window.scrollTo(0, 0);
        break;
      case "what":
        wId = v;
        api.go("whatif");
        break;
      case "later":
        $("#wmin").value = 180;
        calc();
        break;
      case "halve":
        $("#wamt").value = Math.max(
          0.01,
          Math.round(api.tx.get(wId).amount * 50) / 100,
        );
        calc();
        break;
      case "restore":
        what();
        break;
      case "preset":
        mode = v;
        scenario = S.preset(v);
        cleanup();
        builder();
        break;
      case "add":
        if (scenario.length < 10) {
          const a = scenario.at(-1);
          scenario.push({
            from: a.to,
            to: (a.to + 1) % 8,
            amount: a.amount,
            minute: Math.min(1440, (a.minute || 0) + 10),
          });
          cleanup();
          builder();
        }
        break;
      case "del":
        if (scenario.length > 1) {
          scenario.splice(+v, 1);
          cleanup();
          builder();
        }
        break;
      case "sim-export": {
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
        try {
          const r = S.build(scenario);
          api.download(
            "scenario.csv",
            TraceCSV.stringify([
              fields,
              ...r.sorted.map((t) => fields.map((k) => t[k])),
            ]),
          );
        } catch {
          buildRun();
        }
        break;
      }
      case "track":
        stop();
        focusId = v;
        paintFeed();
        break;
      case "follow":
        liveN = liveStart;
        focusId = D.sorted[liveN - 1].id;
        api.go("live");
        playLive();
        break;
      case "toggle":
        if (interval) {
          stop();
          paintFeed();
        } else playLive();
        break;
      case "step":
        stop();
        liveN = Math.min(liveN + 1, D.sorted.length);
        paintFeed();
        break;
      case "jump":
      case "resetFeed":
        stop();
        liveN = key === "jump" ? liveStart : 1;
        focusId = D.sorted[liveN - 1].id;
        paintFeed();
        break;
      case "inspect":
        stop();
        paintFeed();
        api.details("transaction", v);
        break;
    }
  }
  document.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-m]");
    if (b) act(b.dataset.m, b.dataset.v);
  });
  window.Modes = {
    setup,
    draw,
    cleanup,
    rail,
    tabs,
    title: (id) => T(tabs[id][1]),
    linkProfile: (id) =>
      action(
        "profile",
        "Цифровой профиль|Цифрлық профиль|Digital profile",
        "users-round",
        "btn wide",
        id,
      ),
    linkWhat: (id) =>
      action(
        "what",
        "Что, если?|Егер…|What if?",
        "sliders-horizontal",
        "btn wide",
        id,
      ),
  };
})();
