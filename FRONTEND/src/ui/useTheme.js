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

/** Switches the theme. The new one opens as a circle from the button, which shared.css draws. */
function toggle(button) {
  if (!document.startViewTransition) {
    switchTheme();
    return;
  }
  const { left, top, width, height } = button.getBoundingClientRect();
  const x = left + width / 2;
  const y = top + height / 2;
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  root.style.setProperty('--theme-from', `${x}px ${y}px`);
  root.style.setProperty('--theme-radius', `${radius}px`);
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

/** The theme on screen, 'light' or 'dark', and a function that switches and remembers it, given the button pressed. */
export function useTheme() {
  return { theme: useSyncExternalStore(subscribe, currentTheme), toggle };
}
