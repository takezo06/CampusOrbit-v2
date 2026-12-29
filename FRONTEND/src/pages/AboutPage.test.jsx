import { screen, waitFor } from '@testing-library/react';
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

  await user.click(screen.getByRole('button', { name: 'Drive to Zach' }));
  expect(photo('Zach')).toHaveAttribute('aria-pressed', 'true');
  expect(photo('Jed')).toHaveAttribute('aria-pressed', 'false');

  await user.click(photo('Josh'));
  expect(photo('Josh')).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'Drive to Jed' })).toBeInTheDocument();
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
