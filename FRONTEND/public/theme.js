// Runs in <head> before the first paint, so the wrong theme never flashes.
// It is a separate file because the security policy in _headers blocks inline scripts.
(() => {
  const PAGE_COLOURS = { light: '#f5f5f7', dark: '#000000' };
  const root = document.documentElement;
  const device = matchMedia('(prefers-color-scheme: dark)');

  function savedChoice() {
    try {
      const saved = localStorage.getItem('theme');
      return saved in PAGE_COLOURS ? saved : null;
    } catch {
      return null; // Storage is blocked.
    }
  }

  function applyTheme() {
    root.dataset.theme = savedChoice() ?? (device.matches ? 'dark' : 'light');
  }

  function matchBrowserBar() {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', PAGE_COLOURS[root.dataset.theme]);
  }

  applyTheme();
  matchBrowserBar();
  device.addEventListener('change', applyTheme);
  // The theme button (src/ui/useTheme.js) only changes data-theme, so watch for that here.
  new MutationObserver(matchBrowserBar).observe(root, { attributeFilter: ['data-theme'] });
})();
