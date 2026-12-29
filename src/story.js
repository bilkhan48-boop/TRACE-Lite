// The presentation is tied to the supplied demo only. All seven payments come from the detected route.
(() => {
  const L = (ru, kk, en) => ({ kk, en })[document.documentElement.lang] || ru;
  const dlg = document.getElementById("story");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const compact = matchMedia("(max-width: 640px)");
  const durations = [6600, 6100, 5200, 7100, 7400, 0];
  function open({ route, rows, icon, goGraph, goBank }) {
    if (!route || dlg.open) return;
    const moves = route.tx,
      first = moves[0],
      initial = first.amount,
      end = moves.at(-1),
      last = end.to;
    const prior = BankRules.assess(first, rows, BankRules.demo[first.id]);
    const reference = rows.find((t) => t.id === "T000633");
    const paid = moves.filter((m) => m.from === first.to),
      arrivals = moves.filter((m) => m.to === last);
    const sum = (xs) => xs.reduce((n, t) => n + t.amount, 0),
      fmt = (x) => Math.round(x).toLocaleString("ru-RU") + " ₸",
      pct =
        ((100 * sum(arrivals)) / initial).toLocaleString(
          document.documentElement.lang,
          { maximumFractionDigits: 1 },
        ) + "%";
    const span = Math.floor((end.time - first.time) / 60000),
      time = (t) => t.timestamp.slice(11);
    const secs = Math.floor((end.time - first.time) / 1000) % 60;
    const lang = L("мин", "мин", "min"),
      sec = L("с", "с", "s");
    const elapsed = `${span} ${lang} ${String(secs).padStart(2, "0")} ${sec}`;
    const captions = [
      [
        L("До перевода", "Аударымға дейін", "Before payment"),
        L(
          "Почему клиент видит предупреждение?",
          "Клиентке неге ескерту көрсетіледі?",
          "Why warn the customer?",
        ),
        L(
          "Первый платёж этому получателю. Сумма в 116 раз больше медианы двух прошлых платежей.",
          "Алушыға алғашқы төлем. Сома алдыңғы екі төлем медианасынан 116 есе көп.",
          "A first payment to this recipient, 116 times the median of two prior payments.",
        ),
      ],
      [
        L("Сравнение", "Салыстыру", "Comparison"),
        L(
          "Один код +44. Два разных решения.",
          "Код бірдей +44. Екі түрлі шешім.",
          "Same +44 code. Two different outcomes.",
        ),
        L(
          "У второго платежа знакомый получатель и привычная сумма. Код не меняет оценку.",
          "Екінші төлем таныс алушыға жіберілген. Сома әдеттегідей. Код бағаны өзгертпейді.",
          "The second payment has a familiar recipient and a typical amount. The code has no risk weight.",
        ),
      ],
      [
        time(first),
        L(
          "Куда ушли 900 000 ₸?",
          "900 000 ₸ қайда кетті?",
          "Where did 900,000 ₸ go?",
        ),
        L(
          "Открываем историю после платежа. Первый перевод поступил на ACC0223.",
          "Төлемнен кейінгі тарихты ашамыз. Алғашқы аударым ACC0223 шотына түсті.",
          "Now open the later history. The initial transfer reached ACC0223.",
        ),
      ],
      [
        time(paid[0]) + " – " + time(paid.at(-1)),
        L(
          "Сумма расходится по трём счетам",
          "Сома үш шотқа бөлінді",
          "The money splits three ways",
        ),
        L(
          "Каждый перевод заметно меньше исходной суммы. Проверим, куда ведут все три ветви.",
          "Әр аударым бастапқы сомадан аз. Үш тармақтың бағытын тексерейік.",
          "Each transfer is much smaller than the original. Follow all three branches.",
        ),
      ],
      [
        time(arrivals[0]) + " – " + time(end),
        L(
          "Три ветви сходятся у ACC0137",
          "Үш тармақ ACC0137 шотында тоғысты",
          "All three branches reach ACC0137",
        ),
        L(
          "Сверяем время и суммы по каждой ветви. Совпадение требует проверки аналитиком.",
          "Әр тармақтағы уақыт пен соманы салыстырамыз. Сәйкестікті талдаушы тексереді.",
          "Match time and amount along each branch. An analyst needs to review the pattern.",
        ),
      ],
      [
        L("Итог", "Қорытынды", "Summary"),
        L(
          "Что показывает TRACE Lite",
          "TRACE Lite не көрсетеді",
          "What TRACE Lite shows",
        ),
        L(
          "До платежа видны причины предупреждения. После него можно проверить каждую из семи строк CSV.",
          "Төлемге дейін ескерту себебі көрінеді. Кейін CSV файлындағы жеті жолды тексеруге болады.",
          "Before payment, see why a warning appears. Afterwards, trace all seven rows of the CSV.",
        ),
      ],
    ];
    let index = 0,
      elapsedMs = 0,
      playing = !reduce.matches,
      anchor = 0,
      raf,
      animations = [];
    const q = (s) => dlg.querySelector(s);
    const button = (action, label, ic) =>
      `<button type="button" data-st="${action}" title="${label}" aria-label="${label}">${icon(ic, 21)}</button>`;
    dlg.innerHTML = `<div class="st-shell" data-raw><div class="st-top"><b><img src="assets/trace.svg" alt="" width="30" height="30"> TRACE <span>Lite</span></b><span>traficca · ${L("Учебное демо", "Оқу демосы", "Simulation")}</span>${button("exit", L("Закрыть", "Жабу", "Close"), "x")}</div>
  <div class="st-parts">${captions.map(([_, label], i) => `<button data-st="${i}" title="${label}" aria-label="${label}"><i></i></button>`).join("")}</div>
  <div id="st-body"></div>
  <div class="st-bottom">${button("prev", L("Назад", "Артқа", "Back"), "chevron-left")}${button("toggle", "Play", "play")}${button("next", L("Далее", "Келесі", "Next"), "chevron-right")}<span id="st-count"></span><button data-st="open"></button></div></div>`;
    function diagram() {
      const mobile = compact.matches;
      const xy = mobile
        ? [
            [180, 25],
            [180, 114],
            [56, 250],
            [180, 250],
            [304, 250],
            [180, 389],
          ]
        : [
            [90, 184],
            [366, 184],
            [735, 54],
            [735, 184],
            [735, 314],
            [1100, 184],
          ];
      const ids = [first.from, first.to, ...paid.map((m) => m.to), last];
      const pos = (id) => xy[ids.indexOf(id)];
      let links = "",
        labels = "",
        dots = "";
      for (let [i, m] of moves.entries()) {
        const [x, y] = pos(m.from),
          [X, Y] = pos(m.to),
          active = index >= 4 || (index >= 3 && i < 4) || i === 0,
          enter =
            active &&
            (index === 2 || (index === 3 && i > 0) || (index === 4 && i > 3));
        const d = mobile
          ? `M${x},${y} C${x},${(y + Y) / 2} ${X},${(y + Y) / 2} ${X},${Y}`
          : `M${x},${y} C${(x + X) / 2},${y} ${(x + X) / 2},${Y} ${X},${Y}`;
        const color = i > 3 ? "#56efc6" : "#82adff";
        const amount = fmt(m.amount);
        links += `<path d="${d}" fill="none" stroke="#324766" stroke-width="${mobile ? 2 : 3}" stroke-dasharray="5 6"/>`;
        if (!active) continue;
        const xx = mobile ? (i === 0 ? x + 62 : i >= 4 ? x : X) : (x + X) / 2,
          yy = mobile
            ? (y + Y) / 2
            : i === 0 || y === Y
              ? y - 26
              : i > 3
                ? y
                : Y;
        const k = i === 0 ? 0 : i > 3 ? i - 4 : i - 1;
        links += `<path data-link="${i}" d="${d}" pathLength="1" fill="none" stroke="${color}" stroke-width="${mobile ? 2.4 : 4}" ${enter ? 'data-enter="' + k + '"' : ""}/>`;
        labels += `<g ${enter ? 'data-label="' + k + '"' : ""}><rect x="${xx - (mobile ? 42 : 68)}" y="${yy - (mobile ? 10 : 17)}" width="${mobile ? 84 : 136}" height="${mobile ? 20 : 34}" rx="7" fill="#122947"/><text x="${xx}" y="${yy}" fill="${color}" font-size="${mobile ? 12 : 19}">${amount}</text>${mobile ? "" : `<text x="${xx}" y="${yy + (yy === 158 ? 58 : 31)}" fill="#adbedb" font-size="14">${m.id}</text>`}</g>`;
        if (enter)
          dots += `<circle data-dot="${i}" r="${mobile ? 4 : 8}" fill="#fff" opacity="0"/>`;
      }
      const nodes = ids
        .map((id, i) => {
          const [x, y] = xy[i],
            on = i < 2 || index >= 4 || (index === 3 && i < 5),
            w = mobile ? 90 : 142,
            h = mobile ? 32 : 52;
          return `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="${mobile ? 10 : 16}" stroke="${on ? (i === 5 ? "#56efc6" : "#78aaff") : "#334869"}" stroke-width="2" fill="${on ? "#142e50" : "#101e33"}"/><text x="${x}" y="${y}" font-size="${mobile ? 13 : 21}" fill="${on ? "white" : "#8497b2"}">${on ? id : "···"}</text>`;
        })
        .join("");
      return `<svg class="st-graph" viewBox="0 0 ${mobile ? "360 414" : "1190 368"}" text-anchor="middle" dominant-baseline="central" role="img" aria-label="${captions[index][1]}">${links}${labels}${dots}${nodes}</svg>`;
    }
    function pane(k, v, h, hot = false) {
      return `<section class="st-card${hot ? " st-hot" : ""}"><small>${k}</small><b>${v}</b><p>${h}</p></section>`;
    }
    function render() {
      let [tag, title, sub] = captions[index];
      const a = fmt(first.amount),
        b = fmt(sum(arrivals)),
        firstName = L("До платежа", "Төлемге дейін", "Before payment"),
        after = L("После платежа", "Төлемнен кейін", "After payment");
      const check = L(
        "Проверить до перевода",
        "Аударымға дейін тексеру",
        "Review before transfer",
      );
      let stage,
        foot = "";
      if (index === 0) {
        stage =
          pane(
            L(
              "Медиана двух платежей",
              "Екі төлем медианасы",
              "Median of two payments",
            ),
            fmt(prior.baseline),
            "8 020 ₸   ·   7 460 ₸",
          ) + pane(first.id + "   →   " + first.to, a, check, true);
        foot = L(
          "По учебному профилю номер привязан вчера. Дата введена отдельно.",
          "Оқу профилінде нөмір кеше тіркелді. Күні бөлек енгізілді.",
          "The demo phone was linked yesterday. The date is supplied separately.",
        );
      } else if (index === 1) {
        stage =
          pane(first.id + "   ·   +44", a, check, true) +
          pane(
            reference.id + "   ·   +44",
            fmt(reference.amount),
            L("Обычная проверка", "Қалыпты тексеру", "Routine check"),
          );
        foot = L(
          "Оба номера вымышлены. По коду нельзя определить, где находится человек.",
          "Екі нөмір де ойдан шығарылған. Код адамның орнын көрсетпейді.",
          "Both profiles are fictional. A calling code cannot locate a person.",
        );
      } else if (index < 5) {
        stage = diagram();
        const texts = [
          L("На входе", "Кіріс", "Initial transfer"),
          L("По трём ветвям", "Үш тармақпен", "Split across branches"),
          L("У получателя", "Алушыда", "At destination"),
        ];
        foot = `${texts[index - 2]} <strong id="st-total">${[a, fmt(sum(paid)), b][index - 2]}</strong> ${index === 4 ? " · " + pct + " · " + elapsed : ""}`;
      } else {
        stage =
          pane(
            firstName,
            a,
            L(
              "Причины видны до отправки",
              "Себебі жібермес бұрын белгілі",
              "Reasons visible before sending",
            ),
            true,
          ) +
          pane(
            after + "   ·   " + elapsed,
            b,
            pct +
              " · " +
              L(
                "три ветви сошлись",
                "үш тармақ тоғысты",
                "three paths converge",
              ),
          );
        foot = `<div class="st-ids">${moves.map((m) => `<button data-st="tx" data-id="${m.id}">${m.id}</button>`).join("")}</div>`;
      }
      q("#st-body").innerHTML =
        `<div class="st-copy" aria-live="polite"><small>${tag}</small><h2 id="st-title">${title}</h2><p>${sub}</p></div><div class="st-stage">${stage}</div><div class="st-foot">${foot}</div>`;
      q("#st-count").textContent = index + 1 + " / 6";
      q('[data-st="prev"]').disabled = index === 0;
      q('[data-st="next"]').disabled = index === 5;
      q('[data-st="open"]').textContent =
        index < 2
          ? L("Открыть банк", "Банкті ашу", "Open bank")
          : L("Открыть граф", "Графты ашу", "Open graph");
      animations = [...dlg.querySelectorAll("[data-enter]")].map((path) => {
        const i = +path.dataset.link;
        return {
          path,
          dot: q('[data-dot="' + i + '"]'),
          label: q('[data-label="' + path.dataset.enter + '"]'),
          length: path.getTotalLength(),
          delay: 300 + Number(path.dataset.enter) * 1460,
          amount: moves[i].amount,
        };
      });
      update();
    }
    function update() {
      const total = q("#st-total");
      let n = 0;
      for (const a of animations) {
        const u = reduce.matches
            ? 1
            : Math.max(0, Math.min(1, (elapsedMs - a.delay) / 1090)),
          pos = a.path.getPointAtLength(u * a.length);
        a.path.style.strokeDasharray = u + " 1";
        a.dot.setAttribute("cx", pos.x);
        a.dot.setAttribute("cy", pos.y);
        a.dot.setAttribute("opacity", u > 0 && u < 1 ? 1 : 0);
        a.label.setAttribute("opacity", Math.min(1, u * 2));
        n += a.amount * u;
      }
      if (total && total.textContent !== fmt(n)) total.textContent = fmt(n);
      dlg
        .querySelectorAll(".st-parts i")
        .forEach(
          (el, i) =>
            (el.style.transform =
              "scaleX(" +
              (i < index || index === 5
                ? 1
                : i > index
                  ? 0
                  : elapsedMs / durations[index]) +
              ")"),
        );
    }
    function playstate() {
      const label =
        index === 5
          ? L("Сначала", "Қайталау", "Replay")
          : playing
            ? L("Пауза", "Үзіліс", "Pause")
            : L("Продолжить", "Жалғастыру", "Play");
      const b = q('[data-st="toggle"]');
      b.setAttribute("aria-label", label);
      b.title = label;
      b.innerHTML = icon(
        index === 5 ? "rotate-ccw" : playing ? "pause" : "play",
        20,
      );
    }
    function tick(now) {
      if (!dlg.open || !playing) return;
      elapsedMs = Math.max(0, now - anchor);
      if (elapsedMs >= durations[index]) return jump(index + 1, true);
      update();
      raf = requestAnimationFrame(tick);
    }
    function jump(i, run = false) {
      cancelAnimationFrame(raf);
      index = Math.min(5, Math.max(0, i));
      playing = run && index !== 5;
      elapsedMs = 0;
      render();
      playstate();
      dlg.scrollTop = 0;
      if (playing) {
        anchor = performance.now();
        raf = requestAnimationFrame(tick);
      }
    }
    function toggle() {
      if (index === 5) return jump(0, true);
      if (!playing && elapsedMs >= durations[index]) elapsedMs = 0;
      playing = !playing;
      cancelAnimationFrame(raf);
      playstate();
      if (playing) {
        anchor = performance.now() - elapsedMs;
        raf = requestAnimationFrame(tick);
      }
    }
    function manual(i) {
      if (i < 0 || i > 5) return;
      cancelAnimationFrame(raf);
      index = i;
      playing = false;
      elapsedMs = durations[i];
      render();
      playstate();
      dlg.scrollTop = 0;
    }
    function action(key, id) {
      if (key === "exit") return dlg.close();
      if (key === "open") {
        dlg.close();
        return index < 2
          ? goBank(index === 1 ? reference.id : first.id)
          : goGraph();
      }
      if (key === "tx") {
        dlg.close();
        return goGraph(id);
      }
      if (key === "toggle") return toggle();
      if (key === "prev" || key === "next")
        return manual(index + (key === "prev" ? -1 : 1));
      if (/^[0-5]$/.test(key)) manual(+key);
    }
    dlg.onclick = (e) => {
      const b = e.target.closest("[data-st]");
      if (b) action(b.dataset.st, b.dataset.id);
    };
    dlg.onkeydown = (e) => {
      const key = {
        ArrowRight: "next",
        ArrowLeft: "prev",
        " ": "toggle",
        Home: "0",
        End: "5",
      }[e.key];
      if (key) {
        e.preventDefault();
        action(key);
      }
    };
    const resize = () => {
        if (reduce.matches && playing) toggle();
        render();
      },
      hide = () => {
        if (document.hidden && playing) toggle();
      };
    compact.addEventListener("change", resize);
    reduce.addEventListener("change", resize);
    document.addEventListener("visibilitychange", hide);
    dlg.onclose = () => {
      cancelAnimationFrame(raf);
      compact.removeEventListener("change", resize);
      reduce.removeEventListener("change", resize);
      document.removeEventListener("visibilitychange", hide);
      dlg.onclick = dlg.onkeydown = dlg.onclose = null;
      dlg.innerHTML = "";
    };
    dlg.showModal();
    jump(0, playing);
    q('[data-st="toggle"]').focus({ preventScroll: true });
  }
  window.TraceStory = { open };
})();
