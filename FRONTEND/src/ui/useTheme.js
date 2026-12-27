import { useSyncExternalStore } from 'react';

// data-theme on <html> is the one source of truth. public/theme.js sets it before React starts.
const root = document.documentElement;
const currentTheme = () => (root.dataset.theme === 'dark' ? 'dark' : 'light');

function subscribe(onChange) {
  const observer = new MutationObserver(onChange);
  observer.observe(root, { attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

function toggle() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try {
    localStorage.setItem('theme', next);
  } catch {
    // Storage is blocked, so the choice lasts until the page is reloaded.
  }
}

/** The theme on screen, 'light' or 'dark', and a function that switches and remembers it. */
export function useTheme() {
  return { theme: useSyncExternalStore(subscribe, currentTheme), toggle };
}
