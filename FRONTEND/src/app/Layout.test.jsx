import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from 'vitest';
import { useAccountNotice } from '@/rewards/useAccountNotice';
import { admin, saveAccount } from '@/test/fixtures';
import { fakeServer, renderPage } from '@/test/render';
import Layout from './Layout';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, vi.fn()], updateServiceWorker: vi.fn() }),
}));
vi.mock('@/rewards/useAccountNotice', () => ({ useAccountNotice: vi.fn() }));
vi.mock('@/rewards/RankScene', () => ({ default: () => <p>Rank scene</p> }));

const appRoutes = () => (
  <Routes>
    <Route element={<Layout />}>
      <Route index element={<><h1>Home page</h1><Link to="/report">Report now</Link><Link to="/later">Open later</Link></>} />
      <Route path="report" element={<h1>Report page</h1>} />
      <Route path="later" element={<p>Still downloading</p>} />
      <Route path="admin" element={<><h1>Admin page</h1><Link to="/admin/users">Users</Link></>} />
      <Route path="admin/users" element={<><h1>Admin page</h1><Link to="/admin/users">Users</Link></>} />
    </Route>
  </Routes>
);

// jsdom applies no CSS, so the header links and the tab bar are both there. The tab bar is outside the header.
const tabBar = () => screen.getAllByRole('navigation', { name: 'Main' }).find((nav) => !nav.closest('header'));

beforeEach(() => {
  useAccountNotice.mockReturnValue(false);
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

afterEach(() => {
  delete document.documentElement.dataset.theme;
  localStorage.clear();
});

it('has a tab bar with five links that marks the current page and moves to Report', async () => {
  const user = userEvent.setup();
  fakeServer({});
  renderPage(appRoutes());
  await screen.findByRole('heading', { name: 'Home page' });
  const links = within(tabBar()).getAllByRole('link');
  expect(links.map((link) => link.getAttribute('aria-label') ?? link.textContent)).toEqual(['Home', 'Stops', 'Report', 'About', 'Sign up']);
  expect(links[0]).toHaveAttribute('aria-current', 'page');

  await user.click(links[2]);
  expect(screen.getByRole('heading', { name: 'Report page' })).toBeInTheDocument();
  expect(links[2]).toHaveAttribute('aria-current', 'page');
  expect(links[0]).not.toHaveAttribute('aria-current');
});

it('calls the last tab Account for a signed-in student', async () => {
  fakeServer({});
  await saveAccount();
  renderPage(appRoutes());
  await waitFor(() => expect(within(tabBar()).getByRole('link', { name: 'Account' })).toHaveAttribute('href', '/dashboard'));
});

it('marks the account link as where points go, with a dot when there is news', async () => {
  fakeServer({});
  await saveAccount();
  const { unmount } = renderPage(appRoutes());
  const link = await within(tabBar()).findByRole('link', { name: 'Account' });
  expect(document.querySelectorAll('[data-points-target]')).toHaveLength(2); // The tab bar and the header
  expect(link).toHaveAttribute('data-points-target');
  unmount();

  useAccountNotice.mockReturnValue(true);
  renderPage(appRoutes());
  const header = within(screen.getByRole('banner'));
  expect(await header.findByRole('link', { name: 'My account, New confirmations' })).toHaveAttribute('data-points-target');
  expect(await within(tabBar()).findByRole('link', { name: 'Account, New confirmations' })).toHaveAttribute('data-points-target');
  expect(screen.queryAllByRole('link', { name: /New confirmations/ })).toHaveLength(2);
});

it('has the rank scene only for a signed-in student', async () => {
  fakeServer({});
  const { unmount } = renderPage(appRoutes());
  await within(tabBar()).findByRole('link', { name: 'Sign up' });
  expect(screen.queryByText('Rank scene')).toBeNull();
  unmount();

  await saveAccount();
  renderPage(appRoutes());
  expect(await screen.findByText('Rank scene')).toBeInTheDocument();
});

it("focuses the new page's heading after navigation, but not on first load", async () => {
  const user = userEvent.setup();
  fakeServer({});
  renderPage(appRoutes());
  await screen.findByRole('heading', { name: 'Home page' });
  expect(document.body).toHaveFocus();
  expect(window.scrollTo).not.toHaveBeenCalled();

  await user.click(screen.getByRole('link', { name: 'Report now' }));
  expect(screen.getByRole('heading', { name: 'Report page' })).toHaveFocus();
  expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
});

it('focuses the main area when the new page has no heading yet', async () => {
  const user = userEvent.setup();
  fakeServer({});
  renderPage(appRoutes());
  await user.click(await screen.findByRole('link', { name: 'Open later' }));
  expect(screen.getByRole('main')).toHaveFocus();
});

it('leaves focus alone when moving within admin', async () => {
  const user = userEvent.setup();
  fakeServer({});
  renderPage(appRoutes(), { path: '/admin' });
  const link = await screen.findByRole('link', { name: 'Users' });
  await user.click(link);
  expect(screen.getByRole('link', { name: 'Users' })).toHaveFocus();
});

it('switches the theme and renames the button', async () => {
  const user = userEvent.setup();
  fakeServer({});
  renderPage(appRoutes());
  await user.click(await screen.findByRole('button', { name: 'Switch to dark mode' }));
  await user.click(await screen.findByRole('button', { name: 'Switch to light mode' }));
  expect(await screen.findByRole('button', { name: 'Switch to dark mode' })).toBeInTheDocument();
});

it('opens the new theme from the button where the browser can', async () => {
  const user = userEvent.setup();
  const root = document.documentElement;
  let end;
  document.startViewTransition = vi.fn((change) => {
    change();
    return { ready: Promise.resolve(), finished: new Promise((resolve) => { end = resolve; }), skipTransition: vi.fn() };
  });
  try {
    fakeServer({});
    renderPage(appRoutes());
    const before = root.dataset.theme === 'dark' ? 'dark' : 'light';
    await user.click(await screen.findByRole('button', { name: /^Switch to/ }));
    expect(document.startViewTransition).toHaveBeenCalledTimes(1);
    expect(root.dataset.theme).not.toBe(before);
    expect(root).toHaveAttribute('data-theme-change');
    end();
    await waitFor(() => expect(root).not.toHaveAttribute('data-theme-change'));
  } finally {
    delete document.startViewTransition;
    root.dataset.theme = 'light';
  }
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

it('invites students to report from the footer, except on the Report page', async () => {
  const user = userEvent.setup();
  fakeServer({});
  renderPage(appRoutes());
  const footer = within(await screen.findByRole('contentinfo'));
  expect(footer.getByRole('link', { name: 'Source on GitHub' })).toHaveAttribute('href', 'https://github.com/takezo06/CampusOrbit-v2');
  expect(footer.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy');
  expect(footer.getByRole('link', { name: 'Cookies' })).toHaveAttribute('href', '/cookies');
  expect(footer.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms');

  await user.click(footer.getByRole('link', { name: 'Report it' }));
  expect(screen.getByRole('heading', { name: 'Report page' })).toBeInTheDocument();
  expect(footer.queryByRole('link', { name: 'Report it' })).not.toBeInTheDocument();
});

it('cuts no shape for the header marker while the menu is hidden, so it does not grow from the whole menu', () => {
  const sizes = { offsetWidth: 0, offsetLeft: 0 };
  let resized;
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback) { resized = callback; }
    observe() {}
    disconnect() {}
  });
  for (const name of Object.keys(sizes)) vi.spyOn(HTMLElement.prototype, name, 'get').mockImplementation(() => sizes[name]);
  onTestFinished(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  renderPage(appRoutes(), { path: '/report' });
  const marker = document.querySelector('.orbit-nav-marker');
  expect(marker.style.clipPath).toBe('');
  Object.assign(sizes, { offsetWidth: 80, offsetLeft: 40 });
  resized();
  expect(marker.style.clipPath).toContain('40px');
});
