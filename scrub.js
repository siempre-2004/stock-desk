/* Each simulation exposes its current formatted value through aria-valuetext.
   This also changes on reset, date navigation and chart redraws. */
(() => {
  const selector = 'input[type=range]';
  function paint(field) {
    const min = Number(field.min || 0), max = Number(field.max || 100);
    const span = max - min;
    const ratio = span > 0 ? (field.valueAsNumber - min) / span : 0;
    field.style.setProperty('--played', String(ratio));
    if (field.id === 'scrub') {
      // Keep the ruler aligned to actual trading days, even for long imports.
      const stride = [1, 5, 10, 20, 50, 100, 250, 500].find(n => span <= n * 16);
      field.style.setProperty('--tick', stride && span > stride ? (100 * stride / span) + '%' : '100%');
    }
    field.classList.add('scrubber');
  }
  const watch = new MutationObserver(changes => {
    const fields = new Set(changes.map(item => item.target));
    fields.forEach(field => { if (field.matches(selector)) paint(field); });
  });
  // The financial-report exercise recreates its price slider on each visit.
  for (const host of document.querySelectorAll('#riskLab, #fundLab, #scrub')) {
    watch.observe(host, {subtree:true, attributeFilter:['min','max','value','aria-valuetext']});
  }
  function refresh() { document.querySelectorAll(selector).forEach(paint); }
  refresh();
  window.addEventListener('pageshow', refresh);
})();
