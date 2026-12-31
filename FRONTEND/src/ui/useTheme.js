import { useSyncExternalStore } from 'react';
import { letTapsThrough } from './letTapsThrough';

// data-theme on <html> is the one source of truth. public/theme.js sets it before React starts.
const root = document.documentElement;
const currentTheme = () => (root.dataset.theme === 'dark' ? 'dark' : 'light');

function subscribe(onChange) {
  const observer = new MutationObserver(onChange);
  observer.observe(root, { attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

function switchTheme() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try {
    localStorage.setItem('theme', next);
  } catch {
    // Storage is blocked, so the choice lasts until the page is reloaded.
  }
}

let latest = null; // The last transition, because an earlier one may end after it has started

/** Switches the theme. The new one fades in over the old one, as shared.css says. */
function toggle() {
  if (!document.startViewTransition) {
    switchTheme();
    return;
  }
  root.dataset.themeChange = '';

  const transition = document.startViewTransition(switchTheme);
  latest = transition;
  const finish = () => {
    if (latest === transition) delete root.dataset.themeChange;
  };
  transition.ready.catch(() => {}); // A tap or a page change may cut it short.
  transition.finished.then(finish, finish);
  letTapsThrough(transition);
}

/** The theme on screen, 'light' or 'dark', and a function that switches and remembers it. */
export function useTheme() {
  return { theme: useSyncExternalStore(subscribe, currentTheme), toggle };
}
