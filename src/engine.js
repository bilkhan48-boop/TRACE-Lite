/* Retrospective analysis of one complete statement. No external state or calls.
 * All timestamps are on the CSV's local clock, independent of the host timezone.
 */
(function (host) {
  'use strict';
  const MIN = 60000,
    H = 60 * MIN;
  const names = {
    split: 'Разделение и сбор',
    chain: 'Цепочка посредников',
    cycle: 'Замкнутый маршрут',
    funnel: 'Сбор и вывод',
    limit: 'Дробление сумм',
    burst: 'Ночная серия',
    travel: 'Смена города',
    spike: 'Скачок суммы',
    batch: 'Массовая выплата',
    hub: 'Популярный получатель',
    transit: 'Быстрый транзит',
    amount: 'Необычная сумма',
    night: 'Ночное время',
    young: 'Новый счёт',
    normal: 'Обычная операция',
  };
  const level = (score) => (score >= 70 ? 'high' : score >= 40 ? 'medium' : 'low');
  const money = (n) => n.toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ₸';
  const sum = (a) => Math.round(a.reduce((s, t) => s + Math.round(t.amount * 100), 0)) / 100;
  const ratio = (n) => (n * 100).toFixed(1).replace('.0', '').replace('.', ',') + '%';
  const gap = (a, b) => Math.max(1, Math.round((b.time - a.time) / MIN));
  const grouped = (arr, key) => {
    const map = new Map();
    for (const x of arr) {
      const k = key(x);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(x);
    }
    return map;
  };
  const mid = (arr) => (arr[Math.floor((arr.length - 1) / 2)] + arr[Math.floor(arr.length / 2)]) / 2;
  function after(list, time) {
    let l = 0,
      r = list.length;
    while (l < r) {
      const m = (l + r) >> 1;
      if (list[m].time <= time) l = m + 1;
      else r = m;
    }
    return l;
  }
  // Non-overlapping episodes. A failed window advances by one, never a calendar boundary.
  function scan(list, span, count, accept) {
    let right = 0;
    for (let i = 0; i <= list.length - count; i++) {
      while (right < list.length && list[right].time - list[i].time <= span) right++;
      if (right - i >= count && accept(list.slice(i, right))) i = right - 1;
    }
  }
  function mark(t, key, score, ...reasons) {
    if (score > t.score) {
      t.score = score;
      t.kind = key;
      t.reasons = reasons.filter(Boolean).slice(0, 3);
    }
  }
  function profiles(out, inc) {
    for (const [id, list] of out) {
      const amounts = list.map((t) => t.amount).sort((a, b) => a - b);
      const seen = new Set();
      for (const t of list) {
        const other = amounts.slice();
        other.splice(other.indexOf(t.amount), 1);
        const baseline = other.length ? mid(other) : null;
        const multiple = baseline ? t.amount / baseline : 0;
        const newPayee = !seen.has(t.to);
        seen.add(t.to);
        const volume = inc.get(t.to);
        const popular =
          !out.has(t.to) && volume.length >= 12 && new Set(volume.map((x) => x.from)).size >= 12;
        const comparison = baseline
          ? `Сумма в ${multiple.toFixed(1).replace('.', ',')} раза выше медианы других переводов (${money(baseline)}).`
          : '';
        if (t.hour < 5)
          mark(
            t,
            'night',
            24,
            `Перевод в ${t.timestamp.slice(11, 16)}. Серии ночных платежей пока не видно.`,
          );
        if (t.sender_account_age_days <= 30)
          mark(
            t,
            'young',
            18,
            `Счёту отправителя всего ${t.sender_account_age_days} дн. Сам по себе возраст мало говорит о риске.`,
          );
        if (multiple >= 4 && t.amount >= 20000) mark(t, 'amount', multiple >= 6 ? 52 : 41, comparison);
        if (multiple >= 8 && t.amount >= 100000 && newPayee) {
          if (popular)
            mark(
              t,
              'hub',
              61,
              comparison,
              'У получателя не менее 12 разных отправителей и нет исходящих платежей в файле. Это может быть оплата услуги.',
            );
          else
            mark(
              t,
              'spike',
              other.length >= 3 ? 81 : 74,
              comparison,
              'Это первый платёж данному получателю в файле.',
              other.length < 3 ? 'История короткая, вывод требует проверки.' : '',
            );
        }
      }
      // A broad daytime distribution from an established payer is weak evidence on its own.
      const web = list.filter(
        (t) => t.channel === 'web' && t.hour >= 8 && t.hour < 19 && t.sender_account_age_days > 90,
      );
      scan(web, H, 8, (b) => {
        if (new Set(b.map((t) => t.to)).size < 8) return false;
        for (const t of b) {
          if (t.score < 85) {
            t.score = 0;
            mark(
              t,
              'batch',
              28,
              `Дневная серия из ${b.length} переводов через веб. Возможна массовая выплата.`,
            );
          }
        }
        return true;
      });
      for (let i = 1; i < list.length; i++) {
        const a = list[i - 1],
          b = list[i];
        if (
          a.channel === 'card' &&
          b.channel === 'card' &&
          b.time > a.time &&
          b.time - a.time <= 45 * MIN &&
          a.city.toLowerCase() !== b.city.toLowerCase() &&
          b.amount >= 2 * a.amount
        ) {
          for (const t of [a, b])
            mark(
              t,
              'travel',
              t === a ? 76 : 83,
              `Две оплаты картой за ${gap(a, b)} мин. Города — ${a.city} и ${b.city}.`,
              `Сумма выросла с ${money(a.amount)} до ${money(b.amount)}. Связанная операция — ${(t === a ? b : a).id}.`,
              'Город обработки платежа может отличаться от места покупки.',
            );
        }
      }
      scan(
        list.filter((t) => t.hour < 5),
        20 * MIN,
        4,
        (b) => {
          const n = new Set(b.map((t) => t.to)).size;
          if (n < 4) return false;
          for (const t of b)
            mark(
              t,
              'burst',
              86,
              `Ночью деньги ушли ${n} получателям за ${gap(b[0], b.at(-1))} мин.`,
              `Всего ${money(sum(b))} с ${b[0].timestamp.slice(11, 16)} до ${b.at(-1).timestamp.slice(11, 16)}.`,
            );
          return true;
        },
      );
      for (const pair of grouped(list, (t) => t.to).values()) {
        for (const bound of [50000, 100000]) {
          scan(
            pair.filter((t) => t.amount >= bound * 0.98 && t.amount < bound),
            6 * H,
            3,
            (b) => {
              for (const t of b)
                mark(
                  t,
                  'limit',
                  87,
                  `За 6 часов по одной паре счетов прошло ${b.length} переводов чуть ниже ${money(bound)}.`,
                  `Суммарно отправлено ${money(sum(b))}. Стоит проверить цель дробления.`,
                );
              return true;
            },
          );
        }
      }
    }
  }
  function funnels(out, inc) {
    for (const [id, list] of inc) {
      if (list.length < 5) continue;
      for (const t of out.get(id) || []) {
        const arrivals = list.slice(after(list, t.time - 36 * H - 1), after(list, t.time - 1));
        const n = new Set(arrivals.map((x) => x.from)).size;
        if (n < 5) continue;
        const volume = sum(arrivals),
          part = t.amount / volume;
        if (part < 0.85 || part > 1.05) continue;
        for (const x of [...arrivals, t])
          mark(
            x,
            'funnel',
            x === t ? 94 : 88,
            `На ${id} за 36 часов пришло ${money(volume)} от ${n} отправителей.`,
            `Затем ${ratio(part)} общей суммы ушло одним переводом ${t.id}.`,
            t.sender_account_age_days <= 30
              ? `На момент вывода счёту ${t.sender_account_age_days} дн.`
              : '',
          );
      }
    }
  }
  // Edges must be strictly later, with a similar amount. Bound the search for dense graphs.
  function tracePaths(sorted, out, chains) {
    const next = new Map();
    for (const t of sorted) {
      if (t.amount < 10000 || t.to === t.from) continue;
      const list = out.get(t.to) || [],
        links = [];
      for (let j = after(list, t.time); j < list.length && list[j].time - t.time <= 6 * H; j++) {
        const x = list[j],
          r = x.amount / t.amount;
        if (r < 0.85 || r > 1.02 || x.to === x.from || x.amount < 10000) continue;
        links.push(x);
        if (x.time - t.time <= H) {
          for (const e of [t, x])
            mark(
              e,
              'transit',
              56,
              `С ${t.to} за ${gap(t, x)} мин. ушло ${ratio(r)} поступления.`,
              `Связаны ${t.id} и ${x.id}. Двух переводов мало для уверенного вывода.`,
            );
        }
        if (links.length === 10) break;
      }
      next.set(t, links);
    }
    const candidates = [];
    for (const start of sorted) {
      if (!next.get(start)?.length) continue;
      let budget = 300;
      function walk(path, fast) {
        if (--budget < 0) return;
        const last = path.at(-1);
        if (path.length >= 3 && fast) candidates.push({ kind: 'chain', tx: path });
        if (path.length >= 8) return;
        for (const x of next.get(last) || []) {
          if (x.time - start.time > 6 * H) break;
          if (x.to === start.from) {
            if (
              path.length >= 2 &&
              path.length < 5 &&
              x.amount / start.amount >= 0.85 &&
              x.amount / start.amount <= 1.05
            )
              candidates.push({ kind: 'cycle', tx: [...path, x] });
            continue;
          }
          if (path.some((t) => t.from === x.to)) continue;
          const quick = fast && x.time - last.time <= H;
          if (quick || path.length < 4) walk([...path, x], quick);
        }
      }
      walk([start], true);
    }
    const used = new Set();
    candidates.sort(
      (a, b) => Number(b.kind === 'cycle') - Number(a.kind === 'cycle') || b.tx.length - a.tx.length,
    );
    for (const c of candidates) {
      if (c.tx.some((t) => used.has(t))) continue;
      const a = c.tx[0],
        z = c.tx.at(-1),
        loop = c.kind === 'cycle',
        pct = ratio(z.amount / a.amount);
      c.entry = a.amount;
      c.exit = z.amount;
      c.summary = loop
        ? `К отправителю вернулось ${pct} за ${gap(a, z)} мин.`
        : `Через ${c.tx.length - 1} посредников прошло ${pct} исходной суммы.`;
      c.tx.forEach((t, i) => {
        used.add(t);
        mark(
          t,
          c.kind,
          loop ? 95 : i > 0 && i < c.tx.length - 1 ? 96 : 92,
          loop
            ? `Средства вернулись на ${a.from} за ${gap(a, z)} мин. Число переводов — ${c.tx.length}.`
            : `Перевод ${i + 1} из ${c.tx.length}. Каждый посредник отправил дальше не менее 85% за час.`,
          `Начало — ${a.id} на ${money(a.amount)}. Конец — ${z.id} на ${money(z.amount)}.`,
          t.sender_account_age_days <= 30 ? `Счёту отправителя ${t.sender_account_age_days} дн.` : '',
        );
      });
      chains.push(c);
    }
  }
  // A common parent sends to distinct intermediaries which converge on one payee.
  function splits(sorted, out, chains) {
    for (const input of sorted) {
      const arms = out.get(input.to) || [];
      if (arms.length < 3 || input.from === input.to) continue;
      const ends = new Map(),
        endTime = input.time + 2 * H;
      const start = after(arms, input.time);
      for (let i = start; i < Math.min(start + 60, arms.length) && arms[i].time <= endTime; i++) {
        const a = arms[i];
        if (
          a.amount >= 0.85 * input.amount ||
          a.amount < 0.02 * input.amount ||
          a.to === input.from ||
          a.to === input.to
        )
          continue;
        const exits = out.get(a.to) || [],
          j0 = after(exits, a.time);
        for (let j = j0; j < Math.min(j0 + 60, exits.length) && exits[j].time <= endTime; j++) {
          const b = exits[j];
          if (
            b.amount / a.amount < 0.85 ||
            b.amount / a.amount > 1.05 ||
            [a.from, a.to, input.from].includes(b.to)
          )
            continue;
          if (!ends.has(b.to)) ends.set(b.to, new Map());
          const paths = ends.get(b.to);
          if (!paths.has(a.to)) paths.set(a.to, [a, b]);
        }
      }
      for (const [end, paths] of ends) {
        if (paths.size < 3) continue;
        const branches = [...paths.values()],
          part = sum(branches.map((a) => a[0])),
          total = sum(branches.map((a) => a[1]));
        if ([part, total].some((n) => n < input.amount * 0.85 || n > input.amount * 1.05)) continue;
        const steps = [input, ...branches.flat()].sort((a, b) => a.time - b.time);
        const summary = `Через ${paths.size} ветви на ${end} пришло ${ratio(total / input.amount)} исходной суммы.`;
        for (const t of steps)
          mark(
            t,
            'split',
            t === input ? 99 : 98,
            `После ${input.id} сумма ${money(input.amount)} разошлась с ${input.to} по ${paths.size} ветвям.`,
            `За ${gap(input, steps.at(-1))} мин. на ${end} сошлись ${money(total)} (${ratio(total / input.amount)}).`,
          );
        chains.push({ kind: 'split', tx: steps, entry: input.amount, exit: total, summary });
        break;
      }
    }
  }
  // The score measures the priority of reviewing an account. Receiving alone weighs less.
  function accountScores(ids, out, inc) {
    return [...ids]
      .map((id) => {
        const sent = out.get(id) || [],
          received = inc.get(id) || [];
        const list = [...new Set([...sent, ...received])].sort(
          (a, b) => b.score - a.score || b.time - a.time,
        );
        const high = list.filter((t) => t.score >= 70),
          nh = high.length;
        const weight = (t) => (t.from === id ? t.score : Math.round(t.score * 0.65));
        const ref = list.reduce((a, b) => (weight(a) >= weight(b) ? a : b));
        const bonus = nh >= 2 ? Math.min(12, (nh - 1) * 4) : 0;
        const score = Math.min(100, weight(ref) + bonus);
        const reasons = [
          `${ref.from === id ? 'Исходящий' : 'Входящий'} перевод ${ref.id} — ${ref.score}/100. ${names[ref.kind]}.`,
        ];
        if (ref.from !== id) reasons.push('Для получателя учитываем 65% оценки перевода.');
        if (bonus) reasons.push(`Операций высокого риска — ${nh}. За повторяемость добавлено ${bonus} б.`);
        return {
          id,
          score,
          level: level(score),
          reasons,
          ref: ref.id,
          high: nh,
          list,
          income: sum(received),
          expense: sum(sent),
          partners: new Set(list.map((t) => (t.from === id ? t.to : t.from))).size,
        };
      })
      .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  }
  function communities(transactions) {
    const edges = new Map();
    for (const t of transactions) {
      if (t.score < 70) continue;
      for (const k of [t.from, t.to]) {
        if (!edges.has(k)) edges.set(k, new Set());
        edges.get(k).add(t);
      }
    }
    const seen = new Set(),
      groups = [];
    for (const id of edges.keys()) {
      if (seen.has(id)) continue;
      const members = new Set([id]),
        tx = new Set();
      for (const x of members) {
        seen.add(x);
        for (const t of edges.get(x)) {
          members.add(t.from);
          members.add(t.to);
          tx.add(t);
        }
      }
      groups.push({ ids: [...members], tx: [...tx], total: sum([...tx]) });
    }
    return groups.sort((a, b) => b.ids.length - a.ids.length || b.tx.length - a.tx.length);
  }
  function analyze(rows) {
    const transactions = rows.map((t) => ({
      ...t,
      id: t.transaction_id,
      from: t.sender_account,
      to: t.receiver_account,
      time: Date.parse(t.timestamp.replace(' ', 'T') + 'Z'),
      hour: Number(t.timestamp.slice(11, 13)),
      score: 0,
    }));
    const sorted = [...transactions].sort((a, b) => a.time - b.time || a.id.localeCompare(b.id));
    const inc = grouped(sorted, (t) => t.to),
      out = grouped(sorted, (t) => t.from);
    for (const t of sorted) mark(t, 'normal', 6, 'В файле не найдено совпадений с правилами риска.');
    const chains = [];
    profiles(out, inc);
    funnels(out, inc);
    tracePaths(sorted, out, chains);
    splits(sorted, out, chains);
    chains.sort((a, b) => b.entry - a.entry);
    for (const t of sorted) t.level = level(t.score);
    const accounts = accountScores(new Set([...out.keys(), ...inc.keys()]), out, inc);
    const groups = communities(sorted);
    return { transactions, sorted, accounts, chains, groups, total: sum(sorted) };
  }
  const api = { analyze, level, names };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else host.TraceEngine = api;
})(globalThis);
