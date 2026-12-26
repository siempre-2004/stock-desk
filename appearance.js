(() => {
  const page = document.documentElement;
  const preference = window.matchMedia('(prefers-color-scheme: dark)');
  const key = 'stockdesk:appearance';
  const themeColor = document.querySelector('meta[name=theme-color]');
  let choice;
  function refresh() {
    try { choice = localStorage.getItem(key); } catch {}
    apply(choice === 'light' || choice === 'dark' ? choice : preference.matches ? 'dark' : 'light');
  }
  function apply(mode) {
    const dark = mode === 'dark';
    page.dataset.theme = mode;
    themeColor.content = dark ? '#09090b' : '#f5f5f7';
    const button = document.querySelector('#appearance');
    if (!button) return;
    button.title = dark ? '切换到浅色外观' : '切换到深色外观';
    button.setAttribute('aria-label', button.title);
  }
  refresh();
  preference.addEventListener?.('change', () => { if (!choice) refresh(); });
  window.addEventListener('storage', e => { if (e.key === key || !e.key) refresh(); });
  document.addEventListener('DOMContentLoaded', () => {
    apply(page.dataset.theme);
    document.querySelector('#appearance').onclick = () => {
      choice = page.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key, choice); } catch {}
      apply(choice);
    };
  });
})();
