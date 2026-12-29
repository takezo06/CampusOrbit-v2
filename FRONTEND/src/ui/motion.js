import { animate } from 'motion/mini';

const EASE = [0.32, 0.72, 0, 1]; // The same as ease-orbit in tailwind.config.js

/** Whether the device asks for less motion. */
export const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * Animates one element and returns Motion's controls: { finished, stop(), cancel(), complete(), ... }.
 * Returns null when nothing will move, so callers must not depend on it: motion is reduced, or the
 * element cannot animate, as in tests.
 * keyframes: { transform: ['translateY(16px)', 'none'], opacity: [0, 1] }. One value starts from what is on screen
 * options: { duration, delay } in seconds, and ease as a curve such as [0.32, 0.72, 0, 1] or a function
 * The last values stay on the element as inline styles.
 * finished settles only when the animation reaches its end. After stop() or cancel(), and so also when another
 * play() takes over the same value, it never does, so do not wait for it to clean up.
 */
export function play(element, keyframes, options) {
  if (typeof element?.animate !== 'function' || prefersReducedMotion()) return null;
  return animate(element, keyframes, { duration: 0.35, ease: EASE, ...options });
}
