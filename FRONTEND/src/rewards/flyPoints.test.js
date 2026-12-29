import { afterEach, expect, it, vi } from 'vitest';
import { play, prefersReducedMotion } from '@/ui/motion';
import { flyPoints } from './flyPoints';

vi.mock('@/ui/motion', () => ({ play: vi.fn(), prefersReducedMotion: vi.fn(() => false) }));

/** A link that points can fly to. jsdom has no layout, so its size is made up. */
function addTarget(width) {
  const link = document.createElement('a');
  link.dataset.pointsTarget = 'true';
  Object.defineProperty(link, 'offsetWidth', { value: width });
  document.body.append(link);
  return link;
}
const coin = () => document.querySelector('.orbit-coin');

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
  document.body.replaceChildren();
});

it('flies to the link that is on screen, hidden from screen readers, and cleans up', () => {
  vi.useFakeTimers();
  addTarget(0);
  const visible = addTarget(80);
  flyPoints(10, { x: 0, y: 0 });
  expect(coin()).toHaveTextContent('+10');
  expect(coin()).toHaveAttribute('aria-hidden', 'true');
  vi.runAllTimers();
  expect(coin()).toBeNull();
  expect(play).toHaveBeenLastCalledWith(visible, expect.anything(), expect.anything());
  expect(visible.style.transform).toBe('');
});

it('does nothing without a link on screen or with reduced motion', () => {
  addTarget(0);
  flyPoints(10, { x: 0, y: 0 });
  expect(coin()).toBeNull();
  addTarget(80);
  prefersReducedMotion.mockReturnValueOnce(true);
  flyPoints(10, { x: 0, y: 0 });
  expect(coin()).toBeNull();
});
