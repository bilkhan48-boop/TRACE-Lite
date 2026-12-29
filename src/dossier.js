/* One JPEG per A4 page, rasterized locally to preserve Cyrillic across PDF readers. */
(() => {
  function encode(images) {
    const parts = [],
      offsets = [0];
    let size = 0;
    function put(s) {
      const bytes = typeof s === "string" ? new TextEncoder().encode(s) : s;
      parts.push(bytes);
      size += bytes.length;
    }
    function obj(n, s) {
      offsets[n] = size;
      put(n + " 0 obj\n" + s + "\nendobj\n");
    }
    put("%PDF-1.4\n");
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    obj(
      2,
      `<< /Type /Pages /Count ${images.length} /Kids [${images.map((_, i) => 3 + i * 3 + " 0 R").join(" ")}] >>`,
    );
    images.forEach((image, i) => {
      const n = 3 + i * 3,
        draw = "q 595 0 0 842 0 0 cm /P Do Q\n";
      obj(
        n,
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /P ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`,
      );
      obj(n + 1, `<< /Length ${draw.length} >>\nstream\n${draw}endstream`);
      offsets[n + 2] = size;
      put(
        `${n + 2} 0 obj\n<< /Type /XObject /Subtype /Image /Width 1190 /Height 1684 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.length} >>\nstream\n`,
      );
      put(image);
      put("\nendstream\nendobj\n");
    });
    const start = size;
    put("xref\n0 " + offsets.length + "\n0000000000 65535 f \n");
    offsets
      .slice(1)
      .forEach((x) => put(String(x).padStart(10, "0") + " 00000 n \n"));
    put(
      `trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`,
    );
    return new Blob(parts, { type: "application/pdf" });
  }
  async function diagram(api, id) {
    const host = document.createElement("div");
    host.style.cssText =
      "position:absolute;left:-5000px;top:0;width:1010px;height:405px";
    document.body.append(host);
    const net = TraceNetwork.mount(host, {
      data: api.data,
      root: id,
      depth: 1,
    });
    try {
      const svg = net.svg().cloneNode(true);
      svg.setAttribute("width", "1010");
      svg.setAttribute("height", "405");
      svg.setAttribute("font-family", "Arial");
      svg.querySelectorAll(".tn-edge-hit").forEach((p) => p.remove());
      const img = new Image();
      img.src =
        "data:image/svg+xml;charset=utf-8," +
        encodeURIComponent(new XMLSerializer().serializeToString(svg));
      await img.decode();
      return img;
    } finally {
      net.destroy();
      host.remove();
    }
  }
  window.TracePDF = async (api, record, L) => {
    const a = api.acc.get(record.account),
      figure = await diagram(api, a.id),
      pages = [];
    const canvas = document.createElement("canvas");
    canvas.width = 1190;
    canvas.height = 1684;
    const ctx = canvas.getContext("2d"),
      blue = "#2155df",
      ink = "#142849",
      gray = "#566c8b";
    let y = 0;
    function text(s, x, at, size = 23, bold = false, color = ink, max = 1020) {
      ctx.font = (bold ? 700 : 450) + " " + size + "px Inter,Arial";
      ctx.fillStyle = color;
      ctx.fillText(String(s), x, at, max);
    }
    function finish() {
      text("TRACE Lite    /    traficca", 80, 1620, 19, true, gray);
      text(String(pages.length + 1), 1060, 1620, 19, true, gray);
      pages.push(
        Uint8Array.from(
          atob(canvas.toDataURL("image/jpeg", 0.92).split(",")[1]),
          (c) => c.charCodeAt(0),
        ),
      );
    }
    function begin() {
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, 1190, 1684);
      text(
        "TRACE Lite    /    " + L("ДОСЬЕ", "ЕСЕП", "REPORT"),
        80,
        86,
        24,
        true,
        blue,
      );
      text(a.id, 790, 86, 23, true, ink, 310);
      y = 160;
    }
    function space(h) {
      if (y + h > 1560) {
        finish();
        begin();
      }
    }
    function line(s, size = 23, bold = false, c = ink) {
      ctx.font = (bold ? 700 : 450) + " " + size + "px Inter,Arial";
      for (const para of String(s).split("\n")) {
        let row = "";
        for (const token of para.match(/\S{1,42}\s*/g) || []) {
          if (row && ctx.measureText(row + token).width > 1010) {
            space(size + 14);
            text(row, 80, y, size, bold, c);
            y += size + 12;
            row = "";
          }
          row += token;
        }
        space(size + 14);
        text(row, 80, y, size, bold, c);
        y += size + 12;
      }
    }
    begin();
    line(record.title, 38, true);
    line(
      L("Риск", "Тәуекел", "Risk") +
        " " +
        a.score +
        "/100     ·     " +
        L("Входящие", "Кіріс", "In") +
        " " +
        api.money(a.income) +
        "     ·     " +
        L("Исходящие", "Шығыс", "Out") +
        " " +
        api.money(a.expense),
      24,
      true,
      blue,
    );
    y += 18;
    for (const r of a.reasons) line(api.label(r));
    y += 15;
    space(440);
    ctx.drawImage(figure, 80, y, 1010, 405);
    y += 453;
    line(
      L(
        "Соседи на один шаг. Оценка служит ориентиром для ручной проверки.",
        "Бір қадамдық байланыстар. Баға қолмен тексеруге арналған.",
        "One-hop neighbours. The score guides human review.",
      ),
      20,
      false,
      gray,
    );
    y += 16;
    if (record.status != null)
      line(
        [
          L("Новое", "Жаңа", "New"),
          L("На проверке", "Тексерілуде", "In review"),
          L("Завершено", "Аяқталды", "Closed"),
        ][record.status],
        23,
        true,
      );
    if (record.note) line(record.note);
    const ids = record.ids.slice(0, 200);
    line(
      L("Операции", "Операциялар", "Transactions") +
        " · " +
        ids.length +
        " / " +
        record.ids.length,
      27,
      true,
      blue,
    );
    for (const id of ids) {
      const t = api.tx.get(id);
      space(135);
      y += 12;
      line(
        `${id}   ·   ${t.timestamp}   ·   ${api.money(t.amount)}   ·   ${t.score}/100`,
        22,
        true,
      );
      line(
        `${t.from} → ${t.to}   ·   ${t.city}   ·   ${t.channel}`,
        20,
        false,
        gray,
      );
      line(api.label(t.reasons[0]), 21);
      y += 10;
    }
    finish();
    api.download("TRACE-" + a.id + ".pdf", encode(pages), "application/pdf");
  };
})();
