/* Isolated teaching scenarios. Moving the slider never changes operational scores. */
(() => {
  const percent = (f) => (Number.isFinite(f) ? (100 * f).toFixed(2).replace('.', ',') + '%' : '—');
  window.TraceQuality = function (popup) {
    const { data, labels } = window.TRACE_EXAMPLES;
    const t = TraceEngine.analyze(TraceCSV.parse(data)).transactions;
    const truth = new Map(
      labels
        .trim()
        .split(/\r?\n/)
        .slice(1)
        .map((s) => s.split(',')),
    );
    if (t.some((x) => !truth.has(x.id)) || truth.size !== t.length)
      throw Error('Проверьте разметку учебных сценариев.');
    popup(
      'Проверка качества',
      `<div class="quality">
      <b class="chip">Учебные сценарии · ${t.length} операции</b>
      <p>Для этих сценариев мы сами задали метки. Разметка жюри закрыта. Переносить результаты на 1 000 операций организаторов нельзя.</p>
      <label for="threshold">Порог срабатывания <output for="threshold" id="cutoff">70</output></label>
      <input type="range" min="0" max="100" value="70" id="threshold">
      <div id="matrix" aria-live="polite"></div>
      <p>При пороге 70 система пропускает медленную цепочку с интервалом в три часа. Три одинаковые покупки у одного продавца она принимает за дробление.</p>
      <small>Ползунок меняет только этот эксперимент. В приложении и results.csv порог всегда равен 70.</small>
      <button class="btn wide" id="defaultCut">Вернуть порог 70</button></div>`,
    );
    const input = document.getElementById('threshold');
    function update() {
      const cutoff = Number(input.value),
        m = { tp: [], tn: [], fp: [], fn: [] };
      document.getElementById('cutoff').textContent = cutoff;
      for (const x of t) {
        const actual = truth.get(x.id) === '1',
          predicted = x.score >= cutoff;
        m[predicted ? (actual ? 'tp' : 'fp') : actual ? 'fn' : 'tn'].push(x.id);
      }
      const { tp, fp, fn, tn } = m;
      document.getElementById('matrix').innerHTML = `<div class="mini">
        <div><small>Точность · Precision</small><strong>${percent(tp.length / (tp.length + fp.length))}</strong></div>
        <div><small>Полнота · Recall</small><strong>${percent(tp.length / (tp.length + fn.length))}</strong></div></div>
        <div class="properties">
        <span>Верные срабатывания<b>${tp.length}</b></span><span>Ложные тревоги<b>${fp.length}</b></span>
        <span>Пропуски<b>${fn.length}</b></span><span>Верные отклонения<b>${tn.length}</b></span></div>
        <small>Ложные тревоги — ${fp.join(', ') || 'нет'}<br>Пропуски — ${fn.join(', ') || 'нет'}</small>`;
    }
    input.oninput = update;
    document.getElementById('defaultCut').onclick = () => {
      input.value = 70;
      update();
    };
    update();
  };
})();
