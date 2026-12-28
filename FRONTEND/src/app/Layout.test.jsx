import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { admin, saveAccount } from '@/test/fixtures';
import { fakeServer, renderPage } from '@/test/render';
import Layout from './Layout';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, vi.fn()], updateServiceWorker: vi.fn() }),
}));

const appRoutes = () => (
  <Routes>
    <Route element={<Layout />}>
      <Route index element={<p>Home page</p>} />
      <Route path="report" element={<p>Report page</p>} />
    </Route>
  </Routes>
);

it('opens the menu, closes it on Escape and returns focus to the button', async () => {
  const user = userEvent.setup();
  fakeServer({});
  renderPage(appRoutes());
  const toggle = await screen.findByRole('button', { name: 'Open menu' });
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(toggle).toHaveAttribute('aria-controls', 'mobile-menu');
  expect(document.getElementById('mobile-menu')).toBeNull();

  await user.click(toggle);
  expect(screen.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true');
  expect(document.getElementById('mobile-menu')).not.toBeNull();

  await user.keyboard('{Escape}');
  expect(document.getElementById('mobile-menu')).toBeNull();
  expect(screen.getByRole('button', { name: 'Open menu' })).toHaveFocus();
});

it('closes the menu when a link is followed', async () => {
  const user = userEvent.setup();
  fakeServer({});
  renderPage(appRoutes());
  await user.click(await screen.findByRole('button', { name: 'Open menu' }));
  const menu = document.getElementById('mobile-menu');
  await user.click(within(menu).getByRole('link', { name: 'Report' }));
  expect(await screen.findByText('Report page')).toBeInTheDocument();
  expect(document.getElementById('mobile-menu')).toBeNull();
});

it('shows the Admin link only to admins', async () => {
  fakeServer({});
  await saveAccount(admin);
  renderPage(appRoutes());
  // The link is in both the navigation and the footer.
  expect((await screen.findAllByRole('link', { name: 'Admin' })).length).toBeGreaterThan(0);
});

it('hides the Admin link from students', async () => {
  fakeServer({});
  await saveAccount();
  renderPage(appRoutes());
  expect((await screen.findAllByRole('link', { name: 'My account' })).length).toBeGreaterThan(0);
  expect(screen.queryAllByRole('link', { name: 'Admin' })).toHaveLength(0);
});
