import { afterEach, expect, it, onTestFinished, vi } from 'vitest';
import { buzz } from './haptics';
import { play, prefersReducedMotion } from './motion';

const setReducedMotion = (matches) => vi.stubGlobal('matchMedia', () => ({ matches }));
const slideIn = { transform: ['translateY(16px)', 'none'], opacity: [0, 1] };

/** An element whose browser can animate. Returns it with the calls it got. */
function animated() {
  const element = document.createElement('div');
  element.animate = vi.fn(() => ({ cancel: vi.fn(), pause: vi.fn(), play: vi.fn(), playState: 'running' }));
  return element;
}

afterEach(() => {
  delete navigator.vibrate;
});

it('plays keyframes in seconds and returns controls', () => {
  const element = animated();
  const controls = play(element, slideIn, { duration: 0.2 });
  expect(controls.cancel).toBeTypeOf('function');
  expect(element.animate).toHaveBeenCalledTimes(2);
  const [keyframes, timing] = element.animate.mock.calls[0];
  expect(keyframes.transform).toEqual(slideIn.transform);
  expect(timing.duration).toBe(200);
});

it('returns null when motion is reduced', () => {
  setReducedMotion(true);
  const element = animated();
  expect(prefersReducedMotion()).toBe(true);
  expect(play(element, slideIn)).toBeNull();
  expect(element.animate).not.toHaveBeenCalled();
});

it('returns null when there is nothing that can animate', () => {
  setReducedMotion(false);
  expect(prefersReducedMotion()).toBe(false);
  expect(play(document.createElement('div'), slideIn)).toBeNull();
  expect(play(null, slideIn)).toBeNull();
});

it('vibrates for 10 ms on a tap and twice on a new rank', () => {
  navigator.vibrate = vi.fn();
  buzz('tap');
  expect(navigator.vibrate).toHaveBeenLastCalledWith(10);
  buzz('rank');
  expect(navigator.vibrate.mock.lastCall[0]).toHaveLength(3); // On, off, on
});

it('does not vibrate when motion is reduced', () => {
  setReducedMotion(true);
  navigator.vibrate = vi.fn();
  buzz('tap');
  buzz('rank');
  expect(navigator.vibrate).not.toHaveBeenCalled();
});

it('does not fail where vibration is not supported', () => {
  expect(() => buzz('tap')).not.toThrow();
});

it('stays still before the first tap on a page, when browsers refuse and log an error', () => {
  setReducedMotion(false);
  navigator.vibrate = vi.fn();
  navigator.userActivation = { hasBeenActive: false };
  onTestFinished(() => { delete navigator.userActivation; });
  buzz('rank');
  expect(navigator.vibrate).not.toHaveBeenCalled();
  navigator.userActivation.hasBeenActive = true;
  buzz('rank');
  expect(navigator.vibrate).toHaveBeenCalledOnce();
});
