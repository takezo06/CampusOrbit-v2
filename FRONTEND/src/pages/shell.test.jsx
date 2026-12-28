import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import Layout from '@/components/layout/Layout';
import StatusBar from '@/components/StatusBar';
import { db, writeSaved } from '@/lib/db';
import { fakeServer, renderPage } from '@/test/render';
import LoginPage from './LoginPage';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, vi.fn()], updateServiceWorker: vi.fn() }),
}));

const transit = { serverTime: Date.now(), stops: [], vehicles: [] };
const member = { id: 'u1', name: 'Sam Reyes', email: 'sam@up.edu.ph', isAdmin: false };
const account = { user: member, points: 0, level: 1, pointsToNextLevel: 100, reportCount: 0, recent: [] };
const report = (id, state = 'pending') => ({
  id, userId: 'u1', vehicleId: 1, stopId: 1, note: '', seenAt: Date.now(), state, reason: state === 'rejected' ? 'Too soon.' : '',
});
const minutesAgo = (minutes) => Date.now() - minutes * 60_000;

// The status bar is the only element with role="status" on these pages.
const statusText = () => screen.findByRole('status').then((el) => el.textContent);

it('shows nothing in the status bar when all is well', async () => {
  const fetch = fakeServer({ 'GET /transit': transit, 'GET /me': account });
  renderPage(<StatusBar />);
  await waitFor(() => expect(fetch).toHaveBeenCalledWith('/api/transit', expect.anything()));
  await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
});

it.each([
  [1, 'report was not accepted'],
  [2, 'reports were not accepted'],
])('says how many reports were refused (%i)', async (count, words) => {
  fakeServer({ 'GET /transit': transit, 'GET /me': account });
  await writeSaved('account', account);
  for (let index = 0; index < count; index += 1) await db.outbox.add(report(`r${index}`, 'rejected'));
  renderPage(<StatusBar />);
  expect(await statusText()).toContain(`${count} ${words}.`);
});

it.each([
  [1, 'Sign in to send 1 saved report.'],
  [2, 'Sign in to send 2 saved reports.'],
])('asks a signed-out student to sign in (%i waiting)', async (count, text) => {
  fakeServer({ 'GET /transit': transit });
  for (let index = 0; index < count; index += 1) await db.outbox.add(report(`w${index}`));
  renderPage(<StatusBar />);
  expect(await statusText()).toContain(text);
});

it.each([
  [0, "You're offline. Showing sightings from 12 min ago."],
  [1, "You're offline. Showing sightings from 12 min ago. 1 report will be sent when you're back online."],
  [2, "You're offline. Showing sightings from 12 min ago. 2 reports will be sent when you're back online."],
])('says when offline with %i reports waiting', async (count, text) => {
  fakeServer({});
  await writeSaved('account', account);
  await writeSaved('transit', { ...transit, fetchedAt: minutesAgo(12), clockOffset: 0 });
  for (let index = 0; index < count; index += 1) await db.outbox.add(report(`o${index}`));
  renderPage(<StatusBar />);
  expect(await statusText()).toBe(text);
});

it("ignores another student's reports on a shared phone", async () => {
  fakeServer({});
  await writeSaved('account', account);
  await writeSaved('transit', { ...transit, fetchedAt: minutesAgo(12), clockOffset: 0 });
  await db.outbox.bulkAdd([{ ...report('x', 'rejected'), userId: 'u2' }, { ...report('y'), userId: 'u2' }]);
  renderPage(<StatusBar />);
  expect(await statusText()).toBe("You're offline. Showing sightings from 12 min ago.");
});

it('says to connect once when nothing was ever downloaded', async () => {
  fakeServer({});
  renderPage(<StatusBar />);
  expect(await statusText()).toBe("You're offline. Connect once to download stops and vehicles.");
});

function appRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<p>Home page</p>} />
        <Route path="report" element={<p>Report page</p>} />
        <Route path="dashboard" element={<p>Dashboard home</p>} />
        <Route path="login" element={<LoginPage />} />
      </Route>
    </Routes>
  );
}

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
  await writeSaved('account', { ...account, user: { ...member, isAdmin: true } });
  renderPage(appRoutes());
  // The link is in both the navigation and the footer.
  expect((await screen.findAllByRole('link', { name: 'Admin' })).length).toBeGreaterThan(0);
});

it('hides the Admin link from students', async () => {
  fakeServer({});
  await writeSaved('account', account);
  renderPage(appRoutes());
  expect((await screen.findAllByRole('link', { name: 'My account' })).length).toBeGreaterThan(0);
  expect(screen.queryAllByRole('link', { name: 'Admin' })).toHaveLength(0);
});

it('sends a signed-in student straight to the dashboard from the login page', async () => {
  fakeServer({ 'GET /config': { googleClientId: '', devLogin: true }, 'GET /me': account });
  await writeSaved('account', account);
  renderPage(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/dashboard" element={<p>Dashboard home</p>} />
    </Routes>,
    { path: '/login' },
  );
  expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
});

it('says so on the login page when there is no signal', async () => {
  fakeServer({});
  renderPage(<LoginPage />, { path: '/login' });
  expect(await screen.findByRole('alert')).toHaveTextContent('You need a connection to sign in.');
  expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
});

it("says sign-in isn't set up when neither Google nor development login is on", async () => {
  fakeServer({ 'GET /config': { googleClientId: '', devLogin: false } });
  renderPage(<LoginPage />, { path: '/login' });
  expect(await screen.findByText("Sign-in isn't set up yet.")).toBeInTheDocument();
});

it('loads Google sign-in on the login page when a client id is set', async () => {
  fakeServer({ 'GET /config': { googleClientId: 'test-client-id', devLogin: false } });
  renderPage(<LoginPage />, { path: '/login' });
  await waitFor(() =>
    expect(document.querySelector('script[src="https://accounts.google.com/gsi/client"]')).not.toBeNull());
  expect(screen.queryByText("Sign-in isn't set up yet.")).toBeNull();
});

it('signs in with development login and reaches the dashboard', async () => {
  const user = userEvent.setup();
  let signedIn = false;
  const fetch = fakeServer({
    'GET /config': { googleClientId: '', devLogin: true },
    'GET /me': () => (signedIn ? account : { user: null }),
    'POST /auth/dev': () => {
      signedIn = true;
      return { ok: true };
    },
  });
  renderPage(
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/dashboard" element={<p>Dashboard home</p>} />
    </Routes>,
    { path: '/login' },
  );
  await user.type(await screen.findByLabelText('Email'), 'sam@up.edu.ph');
  await user.click(screen.getByRole('button', { name: 'Sign in (development only)' }));
  expect(await screen.findByText('Dashboard home')).toBeInTheDocument();
  const devCall = fetch.mock.calls.find(([url]) => url === '/api/auth/dev');
  expect(JSON.parse(devCall[1].body)).toEqual({ email: 'sam@up.edu.ph' });
});

it('shows the wrong-domain error from the server', async () => {
  const user = userEvent.setup();
  fakeServer({
    'GET /config': { googleClientId: '', devLogin: true },
    'GET /me': { user: null },
    'POST /auth/dev': {
      status: 403,
      body: { error: { code: 'WRONG_DOMAIN', message: 'Please use your @up.edu.ph account.' } },
    },
  });
  renderPage(<LoginPage />, { path: '/login' });
  await user.type(await screen.findByLabelText('Email'), 'sam@gmail.com');
  await user.click(screen.getByRole('button', { name: 'Sign in (development only)' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Please use your @up.edu.ph account.');
});
