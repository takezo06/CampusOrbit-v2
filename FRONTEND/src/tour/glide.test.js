import { afterEach, expect, it, vi } from 'vitest';
import { createGlide } from './glide';

const FRAME = 1000 / 60;

afterEach(() => vi.unstubAllGlobals());

/** Follows aim(n) for a number of frames and returns every position shown. */
function run(glide, aim, frames, from = 0) {
  return Array.from({ length: frames }, (_, n) => glide.follow(aim(n), from + n * FRAME));
}

it('starts at its target and stays on it, however the target moves', () => {
  const glide = createGlide();
  const aim = (n) => ({ left: 10 + n * 3, top: 500 - n * 40 });
  expect(run(glide, aim, 20)).toEqual(Array.from({ length: 20 }, (_, n) => aim(n)));
});

it('leaves for a new target from where it is, without a jump or a bounce, and ends exactly on it', () => {
  const glide = createGlide();
  glide.follow({ top: 0 }, 0);
  expect(glide.follow({ top: 300 }, FRAME, true)).toEqual({ top: 0 });
  const tops = run(glide, () => ({ top: 300 }), 60, 2 * FRAME).map(({ top }) => top);
  expect(tops[0]).toBeGreaterThan(0);
  expect(tops[0]).toBeLessThan(60);
  expect(tops).toEqual(tops.toSorted((a, b) => a - b));
  expect(tops.at(-1)).toBe(300);
});

it('takes on every movement of the target in the same frame, also in the middle of a glide', () => {
  const [still, scrolled] = [createGlide(), createGlide()];
  for (const glide of [still, scrolled]) {
    glide.follow({ top: 0 }, 0);
    glide.follow({ top: 300 }, FRAME, true);
  }
  const without = run(still, () => ({ top: 300 }), 60, 2 * FRAME);
  const withScroll = run(scrolled, (n) => ({ top: 300 - n * 7 }), 60, 2 * FRAME);
  withScroll.forEach(({ top }, n) => expect(top).toBeCloseTo(without[n].top - n * 7, 5));
  expect(withScroll.at(-1)).toEqual({ top: 300 - 59 * 7 });
});

it('can be sent elsewhere half way, and carries on at the same speed', () => {
  const glide = createGlide();
  glide.follow({ top: 0 }, 0);
  glide.follow({ top: 300 }, 0, true);
  const [before, now] = run(glide, () => ({ top: 300 }), 5, FRAME).slice(-2);
  expect(glide.follow({ top: 0 }, 6 * FRAME, true).top).toBe(now.top);
  const next = glide.follow({ top: 0 }, 7 * FRAME);
  expect(next.top - now.top).toBeGreaterThan(0); // Slows down before it turns round
  expect(next.top - now.top).toBeLessThan(now.top - before.top);
});

it('forgets where it was once hidden', () => {
  const glide = createGlide();
  glide.follow({ top: 0 }, 0);
  glide.hide();
  expect(glide.isShown()).toBe(false);
  expect(glide.follow({ top: 300 }, FRAME, true)).toEqual({ top: 300 });
});

it('goes straight to a new target when motion is reduced', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const glide = createGlide();
  glide.follow({ top: 0 }, 0);
  expect(glide.follow({ top: 300 }, FRAME, true)).toEqual({ top: 300 });
});
