/* Directed transaction graph. All coordinates are computed from the current CSV. */
(() => {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const TAU = 2 * Math.PI;
  const ink = '#192c46';
  const colors = ['#16A379', '#DD9124', '#E64C4C'];
  const risk = (score) => (score >= 70 ? 2 : score >= 40 ? 1 : 0);
  const rubrics = ['Низкий', 'Средний', 'Высокий'];
  const amount = (value) => value.toLocaleString('ru-RU', { maximumFractionDigits: 2 }) + ' ₸';
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const active = new WeakMap();
  let instance = 0;

  function el(parent, name, attrs, content) {
    const item = document.createElementNS(NS, name);
    for (const [key, value] of Object.entries(attrs || {})) item.setAttribute(key, value);
    if (content != null) item.textContent = content;
    parent.appendChild(item);
    return item;
  }

  function text(parent, x, y, value, size = 12, weight = 600, fill = ink, anchor = 'middle') {
    return el(
      parent,
      'text',
      {
        x,
        y,
        fill,
        'text-anchor': anchor,
        'font-size': size,
        'font-weight': weight,
        'dominant-baseline': 'central',
      },
      value,
    );
  }

  // A breadth-first search treats inflow and outflow as neighbours. Edges retain direction.
  function collect({ transactions, accounts }, root, depth, chain) {
    const adjacency = new Map();
    const rows = chain || transactions;
    for (const t of rows) {
      const a = t.sender_account,
        b = t.receiver_account;
      if (!adjacency.has(a)) adjacency.set(a, new Set());
      if (!adjacency.has(b)) adjacency.set(b, new Set());
      adjacency.get(a).add(b);
      adjacency.get(b).add(a);
    }
    const levels = chain ? new Map([...adjacency.keys()].map((id) => [id, 0])) : new Map([[root, 0]]);
    if (!chain) {
      for (const [id, level] of levels) {
        if (level >= depth) break;
        for (const next of adjacency.get(id) || []) {
          if (!levels.has(next)) levels.set(next, level + 1);
        }
      }
    }
    const scores = new Map(accounts.map((a) => [a.id, a.score]));
    const nodes = new Map(
      [...levels].map(([id, level]) => [
        id,
        {
          id,
          level,
          root: id === root,
          score: scores.get(id) || 0,
          neighbors: adjacency.get(id) || new Set(),
        },
      ]),
    );
    const pairs = new Map();
    const edges = [];
    for (const t of rows) {
      const a = nodes.get(t.sender_account),
        b = nodes.get(t.receiver_account);
      if (!a || !b) continue;
      // A chain shows each transfer separately, the neighbourhood aggregates parallel arrows.
      if (!pairs.has(a)) pairs.set(a, new Map());
      let e = pairs.get(a).get(b);
      if (chain || !e) {
        e = { a, b, tx: [], total: 0, top: t, order: edges.length + 1 };
        edges.push(e);
        pairs.get(a).set(b, e);
      }
      e.tx.push(t);
      e.total += t.amount;
      if (t.score > e.top.score) e.top = t;
    }
    for (const e of edges) e.twoWay = pairs.get(e.b)?.has(e.a);
    return { nodes, edges };
  }

  // Equally spaced points along the perimeter, including on widescreen displays.
  function ellipse(n, rx, ry, offset = 0) {
    const samples = 360;
    const lengths = [0];
    for (let k = 1; k <= samples; k++) {
      const t = (TAU * (k - 0.5)) / samples;
      lengths.push(lengths[k - 1] + Math.hypot(rx * Math.sin(t), ry * Math.cos(t)));
    }
    let j = 1;
    return Array.from({ length: n }, (_, i) => {
      const target = ((i + offset) / n) * lengths[samples];
      while (j < samples && lengths[j] < target) j++;
      const t = (TAU * (j - 1 + (target - lengths[j - 1]) / (lengths[j] - lengths[j - 1]))) / samples;
      return { x: rx * Math.cos(t), y: ry * Math.sin(t) };
    });
  }

  // Recognize a fan-out followed by a fan-in, independently of IDs and row order.
  function splitFlow(list, edges, w, h) {
    const exits = (node) => edges.filter((e) => e.a === node).map((e) => e.b);
    const hub = list.find((v) => exits(v).length >= 2);
    if (!hub) return false;
    const source = edges.find((e) => e.b === hub)?.a;
    const middle = exits(hub),
      sink = exits(middle[0])[0];
    if (
      !sink ||
      !middle.every((v) => exits(v)[0] === sink) ||
      list.length !== middle.length + (source ? 3 : 2)
    )
      return false;
    const vertical = w < 510 && h > w * 0.85;
    const gap = vertical ? clamp((h - 86) / 3, 113, 145) : clamp((w - 118) / 3, 166, 330);
    const step = vertical
      ? clamp(w / middle.length, 100, 130)
      : clamp((h - 94) / (middle.length - 1), 80, 128);
    function place(v, x, y, r) {
      Object.assign(v, vertical ? { x: y, y: x, r: r - 3 } : { x, y, r });
    }
    if (source) place(source, -gap * 0.91, 0, 22);
    place(hub, 0, 0, 25);
    middle.forEach((v, i) => place(v, gap, step * (i - (middle.length - 1) / 2), 20));
    place(sink, gap * 2, 0, 24);
    for (const e of edges) {
      e.branch = middle.includes(e.a) ? e.a : middle.includes(e.b) ? e.b : null;
      e.split = true;
      e.vertical = vertical;
    }
    return true;
  }

  function layoutChain(nodes, edges, w, h) {
    const list = [...nodes.values()];
    if (splitFlow(list, edges, w, h)) return;
    const n = list.length;
    const cycle = edges.length >= n && n > 2;
    const portrait = w < 485 && h > w * 0.68;
    if (cycle) {
      const x = Math.max(108, w * 0.3),
        y = Math.max(79, h * 0.29);
      const pts =
        n === 3
          ? [
              { x: -x, y: 0 },
              { x, y: -y },
              { x, y },
            ]
          : n === 4
            ? [
                { x: -x, y: -y },
                { x, y: -y },
                { x, y },
                { x: -x, y },
              ]
            : ellipse(n, x, y, 0.5);
      list.forEach((v, i) => Object.assign(v, pts[i], { r: 23, labelUp: pts[i].y < 0 }));
    } else if (portrait) {
      const spacing = clamp(h / n, 63, 94);
      list.forEach((v, i) =>
        Object.assign(v, {
          x: -76,
          y: (i - (n - 1) / 2) * spacing,
          r: 18,
          sideLabel: true,
        }),
      );
    } else {
      // Alternating heights leave a continuous band free for amounts and time.
      const distance = clamp((w - 150) / Math.max(n - 1, 1), 121, 226);
      const height = n < 3 ? 0 : clamp(h * 0.19, 77, 99);
      list.forEach((v, i) =>
        Object.assign(v, {
          x: (i - (n - 1) / 2) * distance,
          y: (i % 2 === 0 ? 1 : -1) * height,
          r: n < 5 ? 29 : 25,
          labelUp: Boolean(i % 2 && height),
        }),
      );
    }
    for (const e of edges) {
      e.sideLabel = portrait && !cycle;
      e.cycle = cycle;
      e.subtitle = !portrait && !cycle;
    }
  }

  function layoutNetwork(nodes, edges, root, w, h) {
    const center = nodes.get(root);
    const first = [...nodes.values()].filter((v) => v.level === 1);
    const second = [...nodes.values()].filter((v) => v.level === 2);
    const n = first.length,
      m = second.length;
    const portrait = w < h * 0.95;
    const dense = n + m > 32;
    const incoming = new Set(edges.filter((e) => e.b === center).map((e) => e.a));
    first.sort((a, b) => Number(incoming.has(a)) - Number(incoming.has(b)) || b.score - a.score);
    Object.assign(center, { x: 0, y: 0, r: 29 });
    if (!n) return;
    if (!m && n <= 2) {
      const sign = incoming.has(first[0]) ? -1 : 1;
      const gap = portrait ? 145 : clamp(w / 3.25, 180, 275);
      first.forEach((v, i) => {
        const offset = (i ? -sign : sign) * gap;
        Object.assign(v, { x: portrait ? 0 : offset, y: portrait ? offset : 0, r: 24 });
      });
      for (const e of edges) {
        e.amount = e.a !== e.b && !e.twoWay && (e.a === center || e.b === center);
        e.sideLabel = portrait;
      }
      return;
    }
    const ratio = clamp(w / h, 0.8, 2);
    let ry = m ? 99 : Math.max(115, Math.min(h * 0.33, 184));
    let rx = Math.max(112, ry * ratio);
    const adjust = Math.max(1, (n * (dense ? 58 : 85)) / (Math.PI * (rx + ry)));
    rx *= adjust;
    ry *= adjust;
    const points = ellipse(n, rx, ry, n % 2 || n === 2 ? 0 : 0.5);
    first.forEach((v, i) =>
      Object.assign(v, points[i], {
        r: n < 7 ? 23 : n < 14 ? 19 : 16,
        labelUp: points[i].y < -20,
      }),
    );
    if (!m) return;
    // Place second-hop accounts near the angular mean of their first-hop peers.
    for (const v of second) {
      const parents = [...v.neighbors].map((id) => nodes.get(id)).filter((q) => q?.level === 1);
      const x = parents.reduce((sum, p) => sum + p.x, 0);
      const y = parents.reduce((sum, p) => sum + p.y, 0);
      v.angle = (Math.atan2(y / ry, x / rx) + TAU) % TAU;
    }
    second.sort((a, b) => a.angle - b.angle || b.score - a.score);
    const rings = Math.ceil(m / (dense ? 54 : 18));
    for (let layer = 0; layer < rings; layer++) {
      const group = second.filter((_, i) => i % rings === layer);
      const outerX = rx + (dense ? 113 + layer * 70 : 151 + layer * 105);
      const outerY = ry + (dense ? 87 + layer * 55 : 102 + layer * 92);
      const places =
        group.length === 1
          ? [{ x: outerX * Math.cos(group[0].angle), y: outerY * Math.sin(group[0].angle) }]
          : ellipse(group.length, outerX, outerY, (layer % 2) * 0.5);
      // A cyclic shift preserves the grouping, reducing crossings.
      let best = 0,
        min = Infinity;
      for (let k = 0; k < group.length; k++) {
        let cost = 0;
        group.forEach((v, i) => {
          const p = places[(i + k) % group.length];
          cost -= Math.cos(v.angle - Math.atan2(p.y / outerY, p.x / outerX));
        });
        if (cost < min) {
          best = k;
          min = cost;
        }
      }
      group.forEach((v, i) => {
        const p = places[(i + best) % places.length];
        Object.assign(v, p, { r: dense ? 10 : 16, labelUp: p.y < 0, compact: dense });
      });
    }
  }

  function route(e) {
    const { a, b } = e;
    if (a === b) {
      const x = a.x,
        y = a.y,
        r = a.r,
        side = a.labelUp ? 1 : -1;
      return {
        d:
          'M ' +
          [x - r, y + side * 6] +
          ' C ' +
          [x - 68, y + side * 82, x + 68, y + side * 82, x + r + 2, y + side * 7],
        x,
        y: y + side * 63,
      };
    }
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const bend = e.twoWay ? Math.min(52, len * 0.26) : 0;
    const cx = e.branch && e.vertical ? e.branch.x : (a.x + b.x) / 2 + (dy * bend) / len;
    const cy = e.branch && !e.vertical ? e.branch.y : (a.y + b.y) / 2 - (dx * bend) / len;
    const endpoint = (p, pad) => {
      const factor = (p.r + pad) / (Math.hypot(cx - p.x, cy - p.y) || 1);
      return [p.x + (cx - p.x) * factor, p.y + (cy - p.y) * factor];
    };
    const d = 'M' + endpoint(a, 4) + ' Q' + [cx, cy] + ' ' + endpoint(b, 5);
    return { d, x: (a.x + b.x + 2 * cx) / 4, y: (a.y + b.y + 2 * cy) / 4 };
  }

  function mount(container, { data, root, depth = 1, chain = null, onAccount, onEdge, step = null }) {
    active.get(container)?.destroy();
    const series = chain?.length ? chain : null;
    const { nodes, edges } = collect(data, root, depth, series);
    const prefix = 'tn-' + ++instance;
    const signal = new AbortController();
    const listen = (element, event, fn, options = {}) =>
      element.addEventListener(event, fn, { ...options, signal: signal.signal });
    container.replaceChildren();
    const svg = el(container, 'svg', {
      xmlns: NS,
      class: 'tn-map',
      width: '100%',
      height: '100%',
      tabindex: 0,
      role: 'group',
      'aria-label':
        (series ? 'Путь переводов' : 'Связи счёта ' + root) +
        '. Выбор узла или стрелки — Enter. Масштаб — плюс и минус, сброс — ноль.',
    });
    const defs = el(svg, 'defs');
    const grid = el(defs, 'pattern', {
      id: prefix + 'grid',
      patternUnits: 'userSpaceOnUse',
      width: 18,
      height: 18,
    });
    el(grid, 'circle', { cx: 9, cy: 9, r: 0.92, fill: '#d9e1ef' });
    el(svg, 'rect', { width: '100%', height: '100%', fill: '#f9fbff' });
    el(svg, 'rect', { width: '100%', height: '100%', fill: 'url(#' + prefix + 'grid)' });
    const stage = el(svg, 'g');
    const tooltip = document.createElement('div');
    tooltip.className = 'tn-tooltip';
    tooltip.hidden = true;
    document.body.appendChild(tooltip);
    const cobalt = '#315dee';
    const palette = [cobalt, '#9cacbf', '#ce8732', '#e85a58', '#c3cedd'];
    const animate = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    palette.forEach((fill, index) => {
      const marker = el(defs, 'marker', {
        id: prefix + 'arrow' + index,
        refX: 9,
        refY: 5,
        markerUnits: 'userSpaceOnUse',
        viewBox: '0 0 10 10',
        markerWidth: index === 0 ? 10 : 8,
        markerHeight: index === 0 ? 10 : 8,
        orient: 'auto',
      });
      el(marker, 'path', { d: 'M0 0L10 5L0 10L2.5 5Z', fill });
    });
    let w = 0,
      h = 0,
      scale = 1,
      base = 1,
      x = 0,
      y = 0;
    let drag = null,
      moved = false,
      hover = null;
    const dense = !series && nodes.size > 32;
    // Keep the selected account's arrows on top of links between its neighbours.
    if (!series) edges.sort((a, b) => Math.min(b.a.level, b.b.level) - Math.min(a.a.level, a.b.level));
    const targets = new WeakMap();

    function target(parent, kind, entity, title) {
      const g = el(parent, 'g', {
        class: 'tn-target tn-' + kind,
        role: 'button',
        tabindex: 0,
        'aria-label': title,
      });
      targets.set(g, { entity, kind, title });
      return g;
    }

    function drawEdge(layer, e) {
      const info =
        e.tx.length === 1
          ? [e.top.id, e.top.timestamp].join(' · ')
          : e.tx.length + ' операций. Открыть с наибольшим риском (' + e.top.id + ')';
      const label =
        e.a.id +
        ' → ' +
        e.b.id +
        '   ' +
        amount(e.total) +
        '\n' +
        info +
        '\nРиск ' +
        e.top.score +
        ' из 100';
      const g = (e.g = target(layer, 'edge', e, label));
      const { d, x, y } = route(e);
      const tone = series
        ? 0
        : dense && !e.a.root && !e.b.root && e.top.score < 40
          ? 4
          : 1 + risk(e.top.score);
      const distant = dense && e.a.level === 2 && e.b.level === 2;
      const width = series ? 2.45 : tone === 4 ? 1 : distant ? 1.4 : tone === 1 ? 1.65 : 2.15;
      el(g, 'path', { d, stroke: 'transparent', 'stroke-width': 15, class: 'tn-edge-hit' });
      e.track = el(g, 'path', {
        d,
        stroke: palette[tone],
        fill: 'none',
        'stroke-width': width,
        'stroke-linecap': 'round',
        'marker-end': 'url(#' + prefix + 'arrow' + tone + ')',
        class: 'tn-track tn-focus',
        'stroke-opacity': distant ? 0.28 : tone === 4 ? 0.7 : 1,
      });
      e.width = width;
      if (series && animate) {
        const dot = el(g, 'circle', { r: 3.65, fill: cobalt, stroke: '#fff', 'stroke-width': 1.25 });
        el(dot, 'animateMotion', {
          path: d,
          dur: '3.1s',
          begin: '-' + e.order * 0.57 + 's',
          repeatCount: 'indefinite',
        });
      }
      if (!series && !e.amount) return;
      const labelX = e.sideLabel ? x + 90 : x;
      const labelY = y + (e.vertical ? 7 : 0);
      const block = el(g, 'g', { transform: 'translate(' + labelX + ' ' + labelY + ')' });
      const value = amount(e.total);
      const small = e.vertical || e.sideLabel;
      const height = e.subtitle ? 43 : small ? 22 : 26;
      const labelWidth = clamp(
        value.length * (small ? 6.5 : 7.8) + (small ? 12 : 16),
        60,
        small ? 92 : 110,
      );
      e.label = el(block, 'rect', {
        x: -labelWidth / 2,
        y: -height / 2,
        rx: 7,
        width: labelWidth,
        height,
        fill: '#fff',
        stroke: series ? '#c5d4fb' : '#d8e2f0',
        'stroke-width': 1.25,
      });
      const size = Math.min(small ? 11 : 12.5, (labelWidth - 10) / (0.62 * value.length));
      e.value = text(block, 0, e.subtitle ? -8 : 0, value, size, 700, series ? '#224fca' : ink);
      if (e.subtitle) {
        e.time = text(block, 0, 9, (e.top.timestamp || '').slice(11, 19), 10.5, 500, '#526783');
      }
      if (e.subtitle) {
        e.time.before(document.createTextNode(' '));
        g.setAttribute('aria-label', value + ' ' + e.time.textContent + ' · ' + label);
      }
    }

    function drawNode(layer, v) {
      const level = risk(v.score);
      const color = colors[level];
      const g = (v.g = target(
        layer,
        'node',
        v,
        v.id + '\n' + rubrics[level] + ' риск · ' + v.score + ' из 100',
      ));
      g.setAttribute('transform', 'translate(' + v.x + ' ' + v.y + ')');
      const r = v.r;
      if (v.root)
        el(g, 'circle', {
          r: r + 8,
          fill: '#4166ef',
          'fill-opacity': 0.11,
          stroke: '#9fb8ff',
          'stroke-width': 1.4,
        });
      el(g, 'circle', {
        r: r + 5,
        fill: 'transparent',
        stroke: color,
        'stroke-opacity': 0,
        class: 'tn-focus',
      });
      el(g, 'circle', { r: r + 1, cy: 2, fill: '#162c49', 'fill-opacity': 0.08 });
      v.disk = el(g, 'circle', {
        r,
        fill: '#fff',
        stroke: color,
        'stroke-width': 2.8,
        class: 'tn-outline',
      });
      el(g, 'circle', { r: r - 3.7, fill: color, 'fill-opacity': 0.065 });
      v.number = text(g, 0, 0, v.score, r * (v.score === 100 ? 0.68 : 0.78), 750);
      const size = v.compact ? 10 : r < 20 ? 11.8 : 12.5;
      const lx = v.sideLabel ? 35 : 0;
      const ly = v.sideLabel ? 0 : (v.labelUp ? -1 : 1) * (r + (v.root ? 20 : 15));
      v.caption = text(
        g,
        lx,
        ly,
        v.id.length > 14 ? v.id.slice(0, 6) + '…' + v.id.slice(-5) : v.id,
        size,
        650,
        ink,
        v.sideLabel ? 'start' : 'middle',
      );
      v.caption.before(document.createTextNode(' '));
      g.setAttribute(
        'aria-label',
        v.score +
          ' ' +
          v.caption.textContent +
          ' · ' +
          rubrics[level] +
          ' риск, ' +
          v.score +
          ' из 100, счёт ' +
          v.id,
      );
      Object.entries({
        'paint-order': 'stroke',
        stroke: '#f9fbff',
        'stroke-width': 5,
        'stroke-linejoin': 'round',
      }).forEach(([key, val]) => v.caption.setAttribute(key, val));
    }

    function setStep(next) {
      step = next || null;
      if (!series || !edges[0]?.g) return;
      const e = edges[step - 1];
      for (const edge of edges) {
        const selected = edge === e;
        edge.g.classList.toggle('tn-quiet', Boolean(e && !selected));
        edge.track.setAttribute('stroke-width', selected ? 3.65 : edge.width);
        edge.label.setAttribute('fill', selected ? cobalt : '#fff');
        edge.label.setAttribute('stroke', selected ? cobalt : '#c5d4fb');
        edge.value.setAttribute('fill', selected ? '#fff' : '#224fca');
        edge.time?.setAttribute('fill', selected ? '#e0ecff' : '#526783');
      }
      for (const v of nodes.values()) {
        v.g.classList.toggle('tn-quiet', Boolean(e && e.a !== v && e.b !== v));
      }
    }

    function paint() {
      stage.setAttribute('transform', 'translate(' + x + ' ' + y + ') scale(' + scale + ')');
      if (series || !nodes.get(root)?.g) return;
      for (const v of nodes.values()) {
        const tiny = !v.root && v.r * scale < 9;
        const hideCaption =
          !v.root && ((v.compact && scale < 1.7) || (dense && scale < 1.1) || scale < 0.63);
        v.number.style.display = tiny ? 'none' : '';
        v.caption.style.display = hideCaption ? 'none' : '';
        v.disk.setAttribute('fill', tiny ? colors[risk(v.score)] : '#fff');
      }
    }

    function fit() {
      if (!w || !h) return;
      // Include captions consistently, even if a previous zoom hid them.
      for (const v of nodes.values()) v.caption.style.display = '';
      const box = stage.getBBox();
      const pad = series ? 14 : 20;
      base = scale = Math.max(0.01, Math.min((w - pad * 2) / box.width, (h - pad * 2) / box.height, 1.12));
      x = w / 2 - (box.x + box.width / 2) * scale;
      y = h / 2 - (box.y + box.height / 2) * scale;
      paint();
    }

    function zoom(factor, cx = w / 2, cy = h / 2) {
      const next = clamp(scale * factor, base * 0.5, Math.max(4, base * 4));
      x = cx + ((x - cx) * next) / scale;
      y = cy + ((y - cy) * next) / scale;
      scale = next;
      paint();
    }

    function redraw() {
      const bounds = svg.getBoundingClientRect();
      if (w === bounds.width && h === bounds.height) return;
      w = bounds.width;
      h = bounds.height;
      if (w < 10 || h < 10) return;
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
      stage.replaceChildren();
      for (const v of nodes.values()) Object.assign(v, { labelUp: false, sideLabel: false });
      if (series) layoutChain(nodes, edges, w, h);
      else layoutNetwork(nodes, edges, root, w, h);
      const links = el(stage, 'g'),
        circles = el(stage, 'g');
      for (const e of edges) drawEdge(links, e);
      for (const v of nodes.values()) drawNode(circles, v);
      fit();
      setStep(step);
    }

    function highlight(subject) {
      if (subject === hover) return;
      hover = subject;
      if (!subject) tooltip.hidden = true;
      if (series) return;
      const node = subject?.kind === 'node' ? subject.entity : null;
      const edge = subject?.kind === 'edge' ? subject.entity : null;
      for (const e of edges) {
        e.g.classList.toggle(
          'tn-dim',
          Boolean((node && node !== e.a && node !== e.b) || (edge && edge !== e)),
        );
      }
      for (const v of nodes.values()) {
        v.g.classList.toggle(
          'tn-dim',
          Boolean(
            (node && v !== node && !v.neighbors.has(node.id)) || (edge && edge.a !== v && edge.b !== v),
          ),
        );
      }
    }

    function hint(subject, sx, sy) {
      highlight(subject);
      if (!subject) return;
      tooltip.textContent = subject.title;
      tooltip.hidden = false;
      tooltip.style.left = clamp(sx + 14, 8, window.innerWidth - tooltip.offsetWidth - 8) + 'px';
      tooltip.style.top =
        (sy > tooltip.offsetHeight + 24 ? sy - tooltip.offsetHeight - 14 : sy + 18) + 'px';
    }

    const find = (event) => targets.get(event.target.closest('.tn-target'));
    function open(target) {
      if (!target) return;
      highlight(null);
      if (target.kind === 'edge') onEdge?.(target.entity.top.id);
      else onAccount?.(target.entity.id);
    }

    listen(svg, 'pointerdown', (event) => {
      if (event.button !== 0 || drag) return;
      highlight(null);
      moved = false;
      drag = { id: event.pointerId, sx: event.clientX, sy: event.clientY, x, y, target: find(event) };
      svg.setPointerCapture(event.pointerId);
    });
    listen(svg, 'pointermove', (event) => {
      if (!drag) {
        if (event.pointerType !== 'touch') hint(find(event), event.clientX, event.clientY);
        return;
      }
      if (event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.sx,
        dy = event.clientY - drag.sy;
      if (Math.hypot(dx, dy) < 4 && !moved) return;
      moved = true;
      svg.classList.add('is-moving');
      x = drag.x + dx;
      y = drag.y + dy;
      paint();
    });
    function release(event) {
      if (drag?.id !== event.pointerId) return;
      const target = drag.target;
      drag = null;
      svg.classList.remove('is-moving');
      if (event.type === 'pointerup' && !moved) open(target);
    }
    listen(svg, 'pointerup', release);
    listen(svg, 'pointercancel', release);
    listen(svg, 'lostpointercapture', release);
    listen(svg, 'pointerleave', () => highlight(null));
    listen(svg, 'focusout', () => highlight(null));
    listen(svg, 'focusin', (event) => {
      if (drag || !find(event) || !event.target.matches(':focus-visible')) return;
      const bounds = event.target.getBoundingClientRect();
      hint(find(event), bounds.left + bounds.width / 2, bounds.top);
    });
    listen(
      svg,
      'wheel',
      (event) => {
        event.preventDefault();
        const bounds = svg.getBoundingClientRect();
        zoom(
          Math.exp(clamp(-event.deltaY * 0.002, -0.35, 0.35)),
          event.clientX - bounds.left,
          event.clientY - bounds.top,
        );
      },
      { passive: false },
    );
    listen(svg, 'keydown', (event) => {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      switch (event.key) {
        case 'Enter':
        case ' ':
          open(find(event));
          break;
        case '+':
        case '=':
          zoom(1.25);
          break;
        case '-':
          zoom(0.8);
          break;
        case '0':
          fit();
          break;
        case 'Escape':
          highlight(null);
          break;
        case 'ArrowLeft':
          x += 35;
          paint();
          break;
        case 'ArrowRight':
          x -= 35;
          paint();
          break;
        case 'ArrowUp':
          y += 35;
          paint();
          break;
        case 'ArrowDown':
          y -= 35;
          paint();
          break;
        default:
          return;
      }
      event.preventDefault();
      event.stopPropagation();
    });
    const observer = new ResizeObserver(redraw);
    observer.observe(svg);
    redraw();
    const api = {
      fit,
      zoom,
      setStep,
      svg: () => svg,
      destroy() {
        observer.disconnect();
        signal.abort();
        tooltip.remove();
        svg.remove();
        if (active.get(container) === api) active.delete(container);
      },
    };
    active.set(container, api);
    return api;
  }

  window.TraceNetwork = { mount };
})();
