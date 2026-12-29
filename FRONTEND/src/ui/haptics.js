import { prefersReducedMotion } from './motion';

const PATTERNS = { tap: 10, rank: [20, 60, 20] }; // Milliseconds on, off, on

/** A light vibration: 'tap' when something is saved, 'rank' for a new rank. iPhones and computers have none. */
export function buzz(kind) {
  // Before the first tap on a page, browsers refuse and log an error.
  if (prefersReducedMotion() || navigator.userActivation?.hasBeenActive === false) return;
  navigator.vibrate?.(PATTERNS[kind]);
}
