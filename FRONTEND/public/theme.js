// Runs in <head> before the first paint, so the wrong theme never flashes.
// It is a separate file because the security policy in _headers blocks inline scripts.
(() => {
  const root = document.documentElement;
  const device = matchMedia('(prefers-color-scheme: dark)');

  function savedChoice() {
    try {
      const saved = localStorage.getItem('theme');
      return saved === 'light' || saved === 'dark' ? saved : null;
    } catch {
      return null; // Storage is blocked.
    }
  }

  function applyTheme() {
    root.dataset.theme = savedChoice() ?? (device.matches ? 'dark' : 'light');
  }

  applyTheme();
  device.addEventListener('change', applyTheme);
})();
