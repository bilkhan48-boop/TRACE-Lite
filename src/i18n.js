(() => {
  let locale = "ru",
    night = false;
  try {
    locale = localStorage.getItem("trace-locale") || "ru";
    night = localStorage.getItem("trace-night") === "1";
  } catch {}
  if (!["ru", "kk", "en"].includes(locale)) locale = "ru";
  const root = document.documentElement;
  root.lang = locale;
  root.dataset.theme = night ? "night" : "day";
  const table = `Обзор рисков|Тәуекелдерге шолу|Risk overview
Показать за 32 секунды|32 секундта көрсету|32-second tour
Банк|Банк|Bank
Проверка перед переводом|Аударым алдындағы тексеру|Pre-transfer review
Проверить в банке|Банкте тексеру|Check in bank
Учебный режим банка. Выберите пример или измените данные получателя.|Банк симуляторы. Мысалды таңдаңыз немесе алушы деректерін өзгертіңіз.|Bank simulator. Pick an example or edit the recipient details.
Обзор|Шолу|Overview
Операции|Операциялар|Transactions
Счета|Шоттар|Accounts
Граф связей|Байланыстар|Network
Лаборатория|Зертхана|Lab
Высокий риск|Жоғары тәуекел|High risk
Средний риск|Орташа тәуекел|Medium risk
Низкий риск|Төмен тәуекел|Low risk
Высокий|Жоғары|High
Средний|Орташа|Medium
Низкий|Төмен|Low
Разделы|Бөлімдер|Sections
Загрузить CSV|CSV жүктеу|Import CSV
Риск — повод для проверки. Решение принимает аналитик.|Тәуекел тексеруге негіз болады. Шешімді талдаушы қабылдайды.|Risk guides review. The analyst decides.
Проверка качества|Сапаны тексеру|Evaluation
Локальная обработка|Жергілікті өңдеу|On-device
Скачать results.csv|results.csv жүктеу|Download results.csv
Всего операций|Барлық операция|Transactions
Уникальных счетов|Бірегей шоттар|Unique accounts
Общий оборот|Жалпы айналым|Total volume
График по датам с операциями, со сглаживанием|Күндер бойынша тегістелген график|Smoothed trend over active dates
Сигналы риска|Тәуекел белгілері|Risk signals
Как считаются сигналы|Белгілер қалай есептеледі|How signals work
Все операции высокого риска|Жоғары тәуекелді операциялар|All high-risk transactions
Маршрут денег|Ақша жолы|Money trail
Предыдущий маршрут|Алдыңғы бағыт|Previous path
Следующий маршрут|Келесі бағыт|Next path
Открыть маршрут в графе|Графта ашу|Open in graph
Воспроизвести маршрут|Бағытты ойнату|Play route
Весь маршрут|Толық бағыт|Full route
Профиль счёта|Шот туралы|Account profile
Увеличить|Үлкейту|Zoom in
Уменьшить|Кішірейту|Zoom out
Вписать граф|Графты сыйдыру|Fit graph
Риск счёта|Шот тәуекелі|Account risk
Пауза|Кідіріс|Pause
Убрать отметку|Белгіні алып тастау|Remove bookmark
Отметить для проверки|Тексеруге белгілеу|Flag for review
Счёт|Шот|Account
Операций|Операциялар|Transactions
Контрагенты|Серіктестер|Counterparties
Входящие|Кіріс|Incoming
Исходящие|Шығыс|Outgoing
Риск|Тәуекел|Risk
Операция|Операция|Transaction
Дата и время|Күні мен уақыты|Date and time
Отправитель|Жіберуші|Sender
Получатель|Алушы|Recipient
Сумма|Сома|Amount
Сигнал|Белгі|Signal
Связи счёта|Шот байланыстары|Account network
Приоритетные операции|Басым операциялар|Priority transactions
Все операции|Барлық операция|All transactions
Номер счёта|Шот нөмірі|Account ID
Операция, счёт или город|Операция, шот немесе қала|Transaction, account or city
Поиск|Іздеу|Search
Сообщество|Топ|Community
Все сообщества|Барлық топ|All communities
Все сигналы|Барлық белгі|All signals
Канал|Арна|Channel
Все каналы|Барлық арна|All channels
Сортировка|Сұрыптау|Sort
Сначала риск|Тәуекел бойынша|Highest risk
По расходам|Шығын бойынша|By expenses
По сумме|Сома бойынша|Highest amount
По связям|Байланыс бойынша|Most links
Сначала новые|Жаңалары алдымен|Newest first
Сбросить фильтры|Сүзгілерді тазалау|Clear filters
Все|Барлығы|All
На проверке|Тексерілуде|For review
Назад|Артқа|Back
Далее|Келесі|Next
Нет отметок для проверки|Белгіленген операция жоқ|No bookmarks
Совпадений нет|Сәйкестік жоқ|No matches
Используйте закладку в строке операции.|Операция жолындағы бетбелгіні басыңыз.|Use the bookmark on a transaction.
Измените запрос или выберите другие фильтры.|Сұрауды немесе сүзгілерді өзгертіңіз.|Change the query or filters.
Сообщества по переводам высокого риска|Жоғары тәуекелді аударымдар топтары|Communities linked by high-risk payments
Счета в каждой группе связаны напрямую или через другие счета. При поиске групп направление перевода не учитывается.|Топтағы шоттар тікелей немесе басқа шоттар арқылы байланысты. Аударым бағыты ескерілмейді.|Each group is connected directly or via other accounts. Direction is ignored for grouping.
Маршруты|Бағыттар|Routes
Соседи|Көршілер|Neighbours
Маршрут|Бағыт|Route
Счёт в центре|Орталық шот|Central account
1 шаг|1 қадам|1 hop
2 шага|2 қадам|2 hops
Граф SVG|SVG графы|SVG graph
Путь перевода|Аударым жолы|Payment history
Открыть профиль|Профильді ашу|View profile
Отчёт по счёту|Шот есебі|Account report
Нажмите на счёт или стрелку, чтобы открыть детали. Перемещайте граф и меняйте масштаб колёсиком.|Ақпаратты ашу үшін шотты немесе жебені басыңыз. Графты жылжытып, масштабты өзгертіңіз.|Select an account or arrow for details. Drag to pan and scroll to zoom.
Закрыть|Жабу|Close
Оценка из 100|100 балдық баға|Score out of 100
Оценка помогает выбрать, что проверить. Решение остаётся за аналитиком.|Баға тексеруге бағыт береді. Шешімді талдаушы қабылдайды.|This score guides review. The analyst decides.
Получено|Алынды|Received
Отправлено|Жіберілді|Sent
Контрагентов|Серіктестер|Counterparties
Как рассчитан риск|Тәуекелді есептеу|Score breakdown
Отчёт CSV|CSV есебі|CSV report
Справка аналитика|Талдау анықтамасы|Analyst brief
Операции счёта|Шот операциялары|Account transactions
Все операции счёта|Шоттың барлық операциясы|All account transactions
Город|Қала|City
Возраст счёта отправителя|Жіберуші шотының жасы|Sender account age
Связи отправителя|Жіберуші байланыстары|Sender network
Показать весь маршрут|Толық бағытты көрсету|Show full route
В первую очередь проверьте|Алдымен тексеріңіз|Review first
Автоматическая сводка по правилам, без внешнего ИИ|Ережеге негізделген автоматты анықтама|Automatic summary based on rules
Выберите вымышленную выписку. Данные обрабатываются только на этом устройстве.|Ойдан шығарылған үзіндіні таңдаңыз. Деректер тек осы құрылғыда өңделеді.|Choose a fictional statement. Processing stays on this device.
Выберите файл или перетащите сюда|Файлды таңдаңыз немесе осында сүйреңіз|Choose or drop a file
CSV в UTF-8 · до 10 МБ · до 10 000 операций|UTF-8 CSV · 10 МБ дейін · 10 000 операцияға дейін|UTF-8 CSV · up to 10 MB · up to 10,000 rows
Выбрать файл CSV|CSV файлын таңдау|Choose CSV
Требования к колонкам|Баған талаптары|Required columns
Открыть демо|Демо ашу|Load demo
Скачать пример|Үлгіні жүктеу|Download sample
Проверяем колонки и ищем связи…|Бағандар мен байланыстар тексерілуде…|Checking columns and tracing links…
Демонстрационный набор открыт|Демо ашылды|Demo loaded
Как устроен анализ|Талдау әдісі|How it works
Что проверять в первую очередь|Алдымен нені тексеру керек|Review priorities
Как читать граф|Графты оқу|Reading the graph
Как оценивается счёт|Шот бағасы|Account scoring
Демонстрационный CSV|Демо CSV|Demo CSV
Отмечено для проверки|Тексеруге белгіленді|Flagged for review
Отметка снята|Белгі алынды|Bookmark removed
Порог срабатывания|Шекті мән|Detection threshold
Вернуть порог 70|70 шегіне оралу|Reset to 70
Точность · Precision|Дәлдік · Precision|Precision
Полнота · Recall|Толықтық · Recall|Recall
Верные срабатывания|Дұрыс белгілер|True positives
Ложные тревоги|Жалған дабылдар|False positives
Пропуски|Өткізілгендер|False negatives
Верные отклонения|Дұрыс терістеулер|True negatives
Разделение и сбор|Бөлу және жинау|Split and merge
Цепочка посредников|Делдалдар тізбегі|Intermediaries
Замкнутый маршрут|Тұйық бағыт|Circular flow
Сбор и вывод|Жинау және шығару|Funnel and exit
Дробление сумм|Соманы бөлшектеу|Structuring
Ночная серия|Түнгі серия|Night burst
Смена города|Қала ауысуы|City switch
Скачок суммы|Күрт өсу|Amount spike
Массовая выплата|Жаппай төлем|Batch payment
Популярный получатель|Жиі алушы|Frequent payee
Быстрый транзит|Жылдам транзит|Fast transit
Необычная сумма|Ерекше сома|Unusual amount
Ночное время|Түнгі уақыт|Night payment
Новый счёт|Жаңа шот|New account
Обычная операция|Қалыпты операция|Routine payment
В файле не найдено совпадений с правилами риска.|Тәуекел ережелерімен сәйкестік жоқ.|No risk rule matched this transaction.
Для получателя учитываем 65% оценки перевода.|Алушы үшін аударым бағасының 65%-ы есептеледі.|Only 65% of a payment score counts for the receiver.
Это первый платёж данному получателю в файле.|Осы алушыға файлдағы алғашқы төлем.|First payment to this payee in the file.
Город обработки платежа может отличаться от места покупки.|Төлем өңделген қала сатып алу орнынан өзгеше болуы мүмкін.|The processing city may differ from the place of purchase.
История короткая, вывод требует проверки.|Тарих қысқа. Қосымша тексеру қажет.|Limited history. Review required.
У получателя не менее 12 разных отправителей и нет исходящих платежей в файле. Это может быть оплата услуги.|Алушыға кемінде 12 шоттан ақша түсті, шығыс жоқ. Бұл қызмет ақысы болуы мүмкін.|At least 12 senders and no outgoing payments. This could be a service provider.`;
  const dict = new Map(
    table.split("\n").map((line) => {
      const [r, k, e] = line.split("|");
      return [r, [k, e]];
    }),
  );
  const patterns = [
    [
      /^После (\S+) сумма (.+?) разошлась с (\S+) по (\d+) ветвям\./,
      "$1 · $3 шотынан $2 сомасы $4 бағытқа бөлінді.",
      "$1 · $3 split $2 across $4 branches.",
    ],
    [
      /^За (\d+) мин\. на (\S+) сошлись (.+?)\.$/,
      "$1 минут ішінде $2 шотына $3 жиналды.",
      "$2 received $3 in $1 min.",
    ],
    [
      /^Через (\d+) ветви на (\S+) пришло (.+) исходной суммы\./,
      "$1 тармақ арқылы $2 шотына бастапқы соманың $3 түсті.",
      "$3 of the original amount reached $2 via $1 branches.",
    ],
    [
      /^Через (\d+) посредников прошло (.+) исходной суммы\./,
      "$1 делдалдан бастапқы соманың $2 өтті.",
      "$2 of the initial amount passed through $1 intermediaries.",
    ],
    [
      /^К отправителю вернулось (.+) за (\d+) мин\./,
      "$2 минутта жіберушіге $1 қайтты.",
      "$1 returned to the sender in $2 minutes.",
    ],
    [
      /^Перевод (\d+) из (\d+)\..+/,
      "$1 / $2. Әр делдал бір сағатта кемінде 85% жіберген.",
      "Transfer $1 of $2. Each intermediary forwarded at least 85% within one hour.",
    ],
    [
      /^Начало — (\S+) на (.+?)\. Конец — (\S+) на (.+)/,
      "Басталуы $1 · $2. Соңы $3 · $4",
      "Start $1 · $2. End $3 · $4",
    ],
    [
      /^Счёту отправителя (?:всего )?(\d+) дн\..*/,
      "Жіберуші шотына $1 күн.",
      "Sender account age is $1 days.",
    ],
    [
      /^На момент вывода счёту (\d+) дн\./,
      "Аударым кезінде шотқа $1 күн.",
      "The account was $1 days old at withdrawal.",
    ],
    [
      /^Средства вернулись на (\S+) за (\d+) мин\. Число переводов — (\d+)\./,
      "$1 шотына ақша $2 минутта $3 аударым арқылы қайтты.",
      "Funds returned to $1 after $3 transfers in $2 minutes.",
    ],
    [
      /^На (\S+) за 36 часов пришло (.+?) от (\d+) отправителей\./,
      "$1 шотына 36 сағатта $3 жіберушіден $2 түсті.",
      "$1 received $2 from $3 senders in 36 hours.",
    ],
    [
      /^Затем (.+) общей суммы ушло одним переводом (.+)/,
      "Кейін $1 бір аударыммен жіберілді · $2",
      "Then $1 left in one transfer · $2",
    ],
    [
      /^Ночью деньги ушли (\d+) получателям за (\d+) мин\./,
      "Түнде $2 минутта $1 алушыға ақша жіберілді.",
      "Night payments to $1 payees in $2 minutes.",
    ],
    [/^Всего (.+) с (.+) до (.+)/, "Барлығы $1 · $2–$3", "Total $1 · $2–$3"],
    [
      /^За 6 часов по одной паре счетов прошло (\d+) переводов чуть ниже (.+)/,
      "Бір жұпта 6 сағатта $2 шегіне жақын $1 аударым.",
      "$1 transfers between two accounts in 6 hours just below $2",
    ],
    [
      /^Суммарно отправлено (.+?)\. Стоит.+/,
      "Барлығы $1. Бөлу себебін тексеріңіз.",
      "Total $1. Check why the amount was split.",
    ],
    [
      /^Сумма в (.+?) раза выше медианы других переводов (.+)/,
      "Басқа аударымдар медианасынан $1 есе көп $2",
      "$1× the median of other transfers $2",
    ],
    [
      /^Две оплаты картой за (\d+) мин\. Города — (.+) и (.+)/,
      "$1 минутта екі карта төлемі · $2 / $3",
      "Two card payments in $1 min · $2 / $3",
    ],
    [
      /^Сумма выросла с (.+) до (.+)\. Связанная операция — (.+)/,
      "Сома $1 → $2. Байланысты операция $3",
      "Amount $1 → $2. Related payment $3",
    ],
    [
      /^Дневная серия из (\d+).+/,
      "Күндіз $1 веб-аударым. Жаппай төлем болуы мүмкін.",
      "$1 daytime web transfers. Possible batch payment.",
    ],
    [
      /^Перевод в (.+?)\. Серии.+/,
      "$1 · Жеке түнгі төлем.",
      "Isolated night payment at $1.",
    ],
    [
      /^С (\S+) за (\d+) мин\. ушло (.+?) поступления\./,
      "$1 шотынан $2 минутта $3 жіберілді.",
      "$1 forwarded $3 in $2 min.",
    ],
    [
      /^Связаны (\S+) и (\S+)\. Двух.+/,
      "$1 және $2 байланысты. Екі аударым жеткіліксіз.",
      "$1 and $2 are linked. Two transfers alone are inconclusive.",
    ],
    [
      /^Операций высокого риска — (\d+)\. За повторяемость добавлено (\d+) б\./,
      "Жоғары тәуекелді $1 операция. Қайталанғаны үшін +$2.",
      "$1 high-risk payments. Repeat bonus +$2.",
    ],
    [
      /^Входящих переводов — (\d+), исходящих — (\d+)\. (.*)/,
      "Кіріс $1 · Шығыс $2. $3",
      "Incoming $1 · Outgoing $2. $3",
    ],
    [
      /^TRACE Lite анализирует.+/,
      "TRACE Lite бүкіл үзіндіні қарап, ең күшті белгі бойынша баға береді.",
      "TRACE Lite analyses the full statement and uses the strongest matching rule.",
    ],
    [
      /^В обзор попадают.+/,
      "Шолу 70 және одан жоғары балдарды көрсетеді. Себептерді көру үшін жолды ашыңыз. Бетбелгі осы құрылғыда сақталады.",
      "The overview flags scores of 70 or more. Open a row for reasons. Bookmarks stay on this device.",
    ],
    [
      /^Число и цвет узла.+/,
      "Түс пен сан шот тәуекелін көрсетеді. Жебе алушыға бағытталған. ▶ арқылы қадамдарды көріңіз.",
      "Numbers and colours show account risk. Arrows point to payees. Press ▶ to replay. Explore one or two hops.",
    ],
    [
      /^Берём максимум.+/,
      "Шығыс ұпайы мен кірістің 65%-ынан ең үлкенін аламыз. Қайта тәуекелді төлем үшін +4, ең көбі +12. Шек 100.",
      "Use the maximum of outgoing scores and 65% of incoming scores, rounded. Each repeat high adds 4, up to 12. Maximum 100.",
    ],
    [
      /^Компоненты графа.+/,
      "Топтар жоғары тәуекелді аударымдармен байланысты. Жабық белгілерсіз дәлдік белгісіз.",
      "Groups connect high-risk transfers. Shared parties can link unrelated events. The jury labels are unavailable.",
    ],
    [
      /^Для этих сценариев.+/,
      "Бұл оқу сценарийлерін өзіміз белгіледік. Нәтиже ұйымдастырушылардың 1000 операциясына қатысты емес.",
      "We labelled these scenarios ourselves. These metrics do not apply to the 1,000 organiser transactions.",
    ],
    [
      /^При пороге 70.+/,
      "70 шегінде үш сағаттық баяу тізбек анықталмайды. Үш бірдей сатып алу бөлшектеу деп белгіленеді.",
      "At 70, a chain with 3-hour gaps is missed and three equal purchases are flagged as structuring.",
    ],
    [
      /^Ползунок меняет.+/,
      "Жүгірткі тек тәжірибеге әсер етеді. Негізгі шек 70.",
      "This slider only changes the experiment. The main threshold remains 70.",
    ],
    [
      /^.*Дата и время в формате.+/,
      "transaction_id, timestamp, sender_account, receiver_account, amount, channel, city, sender_account_age_days · YYYY-MM-DD HH:MM:SS",
      "transaction_id, timestamp, sender_account, receiver_account, amount, channel, city, sender_account_age_days · YYYY-MM-DD HH:MM:SS",
    ],
  ];
  const words = `Группа|Топ|Group
Открыть группу|Топты ашу|Open group
сч.|шот|accounts
оп.|оп.|tx
счетов|шот|accounts
операции|операция|transactions
переводов|аударым|transfers
перевода|аударым|transfers
мин|мин|min
дн.|күн|days
из|ішінен|of
на|сома|for
В зоне высокого риска|Жоғары тәуекел|High risk
Высоких оценок нет|Жоғары баға жоқ|No high scores
Исходящий перевод|Шығыс аударым|Outgoing payment
Входящий перевод|Кіріс аударым|Incoming payment
Шаг|Қадам|Step
Показать шаг|Қадамды көрсету|Show step
Учебные сценарии|Оқу мысалдары|Test scenarios
Вернуть порог|Шекті қалпына келтіру|Reset to
Подготовлен файл|Файл дайын|File ready
Анализ завершён|Талдау дайын|Analysis complete
нет|жоқ|none
Строка|Жол|Row
Не хватает колонок|Бағандар жетіспейді|Missing columns
Предыдущий набор сохранён|Бұрынғы деректер сақталды|Previous data preserved
Операций с риском от 70 в этом файле нет.|Тәуекелі 70-тен жоғары операция жоқ.|No operations scored 70 or higher.
риск|тәуекел|risk`;
  for (const x of words.split("\n")) {
    const [r, k, e] = x.split("|");
    dict.set(r, [k, e]);
  }
  const fragments = [...dict.keys()].sort((a, b) => b.length - a.length);
  const re = new RegExp(
    "(?<![а-яёА-ЯЁ])(" +
      fragments.map((w) => w.replaceAll(".", "\\.")).join("|") +
      ")(?![а-яёА-ЯЁ])",
    "gu",
  );
  function text(s) {
    if (locale === "ru" || !/[А-Яа-яЁё]/.test(s)) return s;
    const index = locale === "kk" ? 0 : 1;
    let v = s.trim();
    if (dict.has(v)) return s.replace(v, dict.get(v)[index]);
    for (const [pat, k, e] of patterns)
      if (pat.test(v)) {
        v = v.replace(pat, index ? e : k);
        break;
      }
    return s.replace(s.trim(), () => v.replace(re, (x) => dict.get(x)[index]));
  }
  function localize(el) {
    if (locale === "ru") return;
    if (el.nodeType === 3) {
      if (
        !el.parentElement ||
        el.parentElement.closest(
          "script,style,textarea,#messages,.casebtn,[data-raw]",
        )
      )
        return;
      const s = text(el.data);
      if (el.data !== s) el.data = s;
      return;
    }
    if (el.nodeType !== 1) return;
    for (const attr of ["aria-label", "title", "placeholder"])
      if (el.hasAttribute(attr))
        el.setAttribute(attr, text(el.getAttribute(attr)));
    for (const child of el.childNodes) localize(child);
  }
  const observer = new MutationObserver((rows) => {
    if (locale === "ru") return;
    observer.disconnect();
    for (const r of rows) for (const n of r.addedNodes) localize(n);
    observe();
  });
  function observe() {
    observer.observe(document.body, { childList: true, subtree: true });
  }
  observe();
  document.addEventListener("change", (e) => {
    if (e.target.id !== "language") return;
    locale = root.lang = e.target.value;
    try {
      localStorage.setItem("trace-locale", locale);
    } catch {}
    document.dispatchEvent(new Event("trace-locale"));
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest("#theme");
    if (!b) return;
    night = !night;
    root.dataset.theme = night ? "night" : "day";
    b.setAttribute("aria-pressed", night);
    try {
      localStorage.setItem("trace-night", night ? "1" : "0");
    } catch {}
  });
  window.Locale = {
    text,
    buttons: (icon) =>
      `<select aria-label="Language" id="language">${["ru", "kk", "en"].map((l) => `<option value="${l}" ${l === locale ? "selected" : ""}>${l === "kk" ? "ҚАЗ" : l.toUpperCase()}</option>`).join("")}</select><button id="theme" class="iconbtn" aria-pressed="${night}" aria-label="${{ ru: "Тёмная тема", kk: "Қараңғы режим", en: "Dark mode" }[locale]}">${icon("moon")}</button>`,
  };
})();
