import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { renderPage } from '@/test/render';
import AboutPage from './AboutPage';

const setReducedMotion = (matches) => vi.stubGlobal('matchMedia', () => ({ matches }));
const photo = (name) => screen.getByRole('button', { name: new RegExp(`^${name}, `) });

it('credits all three members and links to the code', () => {
  setReducedMotion(true);
  renderPage(<AboutPage />);
  expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(
    expect.arrayContaining(['Jed', 'Zach', 'Josh']),
  );
  expect(screen.getByRole('link', { name: 'See the code on GitHub' })).toHaveAttribute('href', 'https://github.com/takezo06/CampusOrbit-v2');
  expect(document.title).toBe('About CampusOrbit');
});

it('drives to the next person from the jeep, and straight to anyone from their photo', async () => {
  const user = userEvent.setup();
  setReducedMotion(true);
  renderPage(<AboutPage />);
  expect(photo('Jed')).toHaveAttribute('aria-pressed', 'true');

  await user.click(screen.getByRole('button', { name: 'Drive to the next person' }));
  expect(photo('Zach')).toHaveAttribute('aria-pressed', 'true');
  expect(photo('Jed')).toHaveAttribute('aria-pressed', 'false');

  await user.click(photo('Josh'));
  expect(photo('Josh')).toHaveAttribute('aria-pressed', 'true');

  await user.click(screen.getByRole('button', { name: 'Drive to the next person' }));
  expect(photo('Jed')).toHaveAttribute('aria-pressed', 'true');
});

it('can be sent somewhere else while it is still arriving', async () => {
  const user = userEvent.setup();
  setReducedMotion(false);
  renderPage(<AboutPage />);
  await user.click(photo('Josh'));
  const scene = screen.getByRole('group', { name: 'The team in orbit' });
  await waitFor(() => expect(scene.style.getPropertyValue('--turn')).toBe('120.00deg'), { timeout: 4000 });
  expect(photo('Josh')).toHaveAttribute('aria-pressed', 'true');
});

/**
 * Presses a photo, moves right in steps and returns a function that lets go after holding still.
 * jsdom has no layout, so the planet is given a place. The events carry their own times.
 */
function dragFrom(element, scene, distance) {
  scene.setPointerCapture = vi.fn();
  scene.querySelector('[data-centre]').getBoundingClientRect = () => ({ left: 100, top: 200, width: 100, height: 100 });
  let time = 0;
  const pointer = (type, target, clientX, buttons) => {
    const event = new MouseEvent(type, { bubbles: true, clientX, clientY: 100, button: 0, buttons });
    Object.defineProperties(event, { pointerId: { value: 1 }, isPrimary: { value: true }, timeStamp: { value: time } });
    fireEvent(target, event);
    time += 16;
  };
  pointer('pointerdown', element, 150, 1);
  for (let moved = 10; moved <= distance; moved += 10) pointer('pointermove', element, 150 + moved, 1);
  return () => {
    time += 300;
    pointer('pointerup', window, 150 + distance, 0);
  };
}

it('turns with a drag, stops at a person, and does not count the release as a tap', () => {
  setReducedMotion(true);
  renderPage(<AboutPage />);
  const scene = screen.getByRole('group', { name: 'The team in orbit' });
  const release = dragFrom(photo('Zach'), scene, 400);
  const turn = parseFloat(scene.style.getPropertyValue('--turn'));
  expect(turn).toBeGreaterThan(45); // Dragged right, so it turns clockwise
  expect(turn % 120).not.toBe(0);

  release();
  expect(photo('Josh')).toHaveAttribute('aria-pressed', 'true');
  expect(parseFloat(scene.style.getPropertyValue('--turn')) % 120).toBe(0);
  fireEvent.click(photo('Zach'), { detail: 1 });
  expect(photo('Josh')).toHaveAttribute('aria-pressed', 'true');
});

it('keeps driving after a press that is released outside the scene', async () => {
  setReducedMotion(false);
  renderPage(<AboutPage />);
  const scene = screen.getByRole('group', { name: 'The team in orbit' });
  dragFrom(photo('Jed'), scene, 0)();
  await waitFor(() => expect(scene.style.getPropertyValue('--turn')).toBe('0.00deg'), { timeout: 4000 });
});
