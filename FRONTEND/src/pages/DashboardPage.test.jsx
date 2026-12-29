import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { expect, it } from 'vitest';
import { db, readSaved, writeSaved } from '@/lib/db';
import { queryKeys } from '@/lib/queryKeys';
import { saveAccount, saveTransit, savedReport, oldStudent, student, admin } from '@/test/fixtures';
import { fakeServer, renderPage, requests } from '@/test/render';
import DashboardPage from './DashboardPage';

it('lists waiting and refused reports and lets the student dismiss a refused one', async () => {
  await saveTransit();
  await saveAccount();
  await db.outbox.bulkAdd([
    savedReport(),
    savedReport({ id: 'r', state: 'rejected', reason: 'Too soon.' }),
  ]);
  fakeServer({ 'GET /me': student, 'GET /leaderboard': { leaders: [] } });
  renderPage(<DashboardPage />, { path: '/dashboard' });
  const waiting = await screen.findByRole('heading', { name: 'Waiting to send' });
  expect(waiting).toBeInTheDocument();
  expect(screen.getByText('Too soon.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  await waitFor(() => expect(screen.queryByText('Too soon.')).not.toBeInTheDocument());
  expect(await db.outbox.get('w')).toBeDefined();
  expect(screen.getByRole('heading', { name: 'My account' })).toHaveFocus();
});

it('shows rank, points, the leaderboard with yourself marked, and recent reports', async () => {
  await saveTransit();
  const withHidden = {
    ...student,
    recent: [{ id: 'h', plateNumber: 'VFK307', stopName: 'Gate 1', seenAt: Date.now(), points: 0, hidden: true }],
  };
  await saveAccount(withHidden);
  fakeServer({
    'GET /me': withHidden,
    'GET /leaderboard': { leaders: [{ rank: 1, name: 'Ana R.', level: 5, isYou: false }, { rank: 2, name: 'Sam C.', level: 1, isYou: true, points: 30 }] },
  });
  renderPage(<DashboardPage />, { path: '/dashboard' });
  const board = await screen.findByRole('heading', { name: 'Top reporters' });
  expect(await within(board.parentElement).findByText(/Sam C\. \(you\)/)).toBeInTheDocument();
  expect(within(board.parentElement).getAllByRole('listitem').map((row) => row.textContent)).toEqual([
    '1. Ana R.Barker, level 5 ', '2. Sam C. (you)Pasahero, level 1 30 points',
  ]);
  expect(screen.getByText('Level 1, Pasahero. 30 points. 70 points to level 2.')).toBeInTheDocument();
  expect(screen.getByText('Hidden by an admin')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  expect(screen.getByRole('progressbar', { name: 'Progress to the next level' })).toHaveAttribute('value', '30');
});

it('shows a student without reports what to do first', async () => {
  const newcomer = { ...student, points: 0, reportCount: 0 };
  await saveAccount(newcomer);
  fakeServer({ 'GET /me': newcomer, 'GET /leaderboard': { leaders: [] } });
  renderPage(<DashboardPage />, { path: '/dashboard' });
  expect(await screen.findByRole('link', { name: 'Report a sighting' })).toHaveAttribute('href', '/report');
  expect(screen.getByText(/Each one earns 10 points/)).toBeInTheDocument();
});

it('warns before signing out with reports still waiting, and cancel keeps the student signed in', async () => {
  await saveTransit();
  await saveAccount();
  await db.outbox.add(savedReport());
  const fetch = fakeServer({ 'GET /me': student, 'GET /leaderboard': { leaders: [] }, 'POST /auth/sign-out': { ok: true } });
  renderPage(<DashboardPage />, { path: '/dashboard' });
  await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
  expect(screen.getByText(/1 report hasn't been sent/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  // The words stay for as long as the dialog takes to leave.
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByText(/1 report hasn't been sent/)).not.toBeVisible();
  expect(requests(fetch, 'POST /auth/sign-out')).toHaveLength(0);
});

it('cancels sign-out on Escape, sends nothing and returns focus to Sign out', async () => {
  await saveTransit();
  await saveAccount();
  await db.outbox.add(savedReport());
  const fetch = fakeServer({ 'GET /me': student, 'GET /leaderboard': { leaders: [] }, 'POST /auth/sign-out': { ok: true } });
  renderPage(<DashboardPage />, { path: '/dashboard' });
  const signOut = await screen.findByRole('button', { name: 'Sign out' });
  await screen.findByRole('heading', { name: 'Waiting to send' });
  await userEvent.click(signOut);
  expect(screen.getByRole('dialog', { name: 'Sign out?' })).toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(signOut).toHaveFocus();
  expect(requests(fetch, 'POST /auth/sign-out')).toHaveLength(0);
});

it('links admins, and only admins, to the admin pages', async () => {
  await saveAccount(admin);
  fakeServer({ 'GET /me': admin, 'GET /leaderboard': { leaders: [] } });
  renderPage(<DashboardPage />, { path: '/dashboard' });
  expect(await screen.findByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin');
});

it('signs out and keeps the waiting reports on the phone', async () => {
  await saveTransit();
  await saveAccount();
  await db.outbox.add(savedReport());
  fakeServer({ 'GET /me': student, 'GET /leaderboard': { leaders: [] }, 'POST /auth/sign-out': { ok: true } });
  renderPage(
    <Routes>
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/login" element={<p>Login page</p>} />
    </Routes>,
    { path: '/dashboard' },
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
  await userEvent.click(screen.getByRole('button', { name: 'Sign out anyway' }));
  await screen.findByText('Login page');
  expect(await db.outbox.count()).toBe(1);
});

it('says sign-out needs a connection when offline', async () => {
  await saveTransit();
  await saveAccount();
  fakeServer({ 'GET /me': student, 'GET /leaderboard': { leaders: [] } });
  renderPage(<DashboardPage />, { path: '/dashboard' });
  await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
  await screen.findByText('You need a connection to sign out.');
  expect(screen.getByRole('button', { name: 'Sign out' })).toHaveFocus();
});

it('sends guests to sign in from the account page', async () => {
  fakeServer({});
  renderPage(
    <Routes>
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/login" element={<p>Login page</p>} />
    </Routes>,
    { path: '/dashboard' },
  );
  await screen.findByText('Login page');
});

it('forgets the leaderboard on sign-out, so the next student on this phone never sees it', async () => {
  await saveAccount();
  fakeServer({
    'GET /me': student,
    'GET /leaderboard': { leaders: [{ rank: 1, name: 'Sam C.', points: 30, isYou: true }] },
    'POST /auth/sign-out': { ok: true },
  });
  const { client } = renderPage(
    <Routes>
      <Route path="/dashboard" element={<DashboardPage />} />
      <Route path="/login" element={<p>Login page</p>} />
    </Routes>,
    { path: '/dashboard' },
  );
  await screen.findByText(/Sam C\. \(you\)/);
  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  await screen.findByText('Login page');
  await waitFor(() => expect(client.getQueryData(queryKeys.leaderboard)).toBeUndefined());
});

const plainServer = (account = student) => fakeServer({ 'GET /me': account, 'GET /leaderboard': { leaders: [] } });
const recent = (extra) => ({ id: 'a', plateNumber: 'VFK307', stopName: 'Gate 1', seenAt: Date.now(), points: 10, bonus: 0, confirmations: 0, hidden: false, ...extra });

it('works with an account and a leaderboard from before levels and badges', async () => {
  const old = { ...oldStudent, recent: [{ id: 'a', plateNumber: 'VFK307', stopName: 'Gate 1', seenAt: Date.now(), points: 10, hidden: false }] };
  await saveAccount(old);
  fakeServer({ 'GET /leaderboard': { leaders: [{ rank: 1, name: 'Ana R.', points: 310, isYou: false }] } });
  renderPage(<DashboardPage />, { path: '/dashboard' });
  expect(await screen.findByText('1. Ana R.')).toBeInTheDocument();
  expect(screen.queryByText(/310/)).not.toBeInTheDocument();
  expect(screen.getByText('+10 points')).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Badges' })).not.toBeInTheDocument();
  expect(await readSaved('seenConfirmations:u1')).toBeUndefined();
});

it('counts a waiting report in the points and the bar', async () => {
  await saveTransit();
  await saveAccount();
  await db.outbox.add(savedReport());
  plainServer();
  renderPage(<DashboardPage />, { path: '/dashboard' });
  expect(await screen.findByText('Level 1, Pasahero. 40 points. 60 points to level 2.')).toBeInTheDocument();
  expect(screen.getByRole('progressbar', { name: 'Progress to the next level' })).toHaveAttribute('value', '40');
});

it('shows progress on every badge, and celebrates one only on the visit after it was earned', async () => {
  const before = { ...student, badges: student.badges.map((badge) => ({ ...badge, have: 0 })) };
  const badges = async () => within((await screen.findByRole('heading', { name: 'Badges' })).parentElement).getAllByRole('listitem').map((item) => item.textContent);
  await saveAccount(before);
  plainServer(before);
  const first = renderPage(<DashboardPage />, { path: '/dashboard' });
  expect((await badges())[1]).toMatch(/Campus regular.*0 of 25/);
  await waitFor(async () => expect(await readSaved('seenRewards:u1')).toEqual({ points: 30, badges: [] }));
  first.unmount();

  await saveAccount();
  plainServer();
  const second = renderPage(<DashboardPage />, { path: '/dashboard' });
  await waitFor(async () => expect((await badges())[0]).toMatch(/First sighting.*Just earned/));
  await waitFor(async () => expect((await readSaved('seenRewards:u1')).badges).toEqual(['first']));
  second.unmount();

  renderPage(<DashboardPage />, { path: '/dashboard' });
  await waitFor(async () => expect((await badges())[0]).toMatch(/First sighting.*Earned/));
  expect(screen.queryByText(/Just earned/)).not.toBeInTheDocument();
});

it('marks sightings that others confirmed since the last visit, and says how many', async () => {
  const account = { ...student, recent: [
    recent({ id: 'backed', confirmations: 2, bonus: 5 }),
    recent({ id: 'one', confirmations: 1 }),
    recent({ id: 'same', confirmations: 3, bonus: 5 }),
    recent({ id: 'hidden', confirmations: 4, hidden: true, points: 0 }),
  ] };
  await saveAccount(account);
  await writeSaved('seenConfirmations:u1', { backed: 1, same: 3 });
  plainServer(account);
  renderPage(<DashboardPage />, { path: '/dashboard' });
  const list = (await screen.findByRole('heading', { name: 'Recent reports' })).parentElement;
  await within(list).findAllByText(/New:/);
  expect(within(list).getAllByRole('listitem').map((row) => row.lastChild.textContent)).toEqual([
    'New: Backed up +5+10 points', 'New: Confirmed by 1 student+10 points', 'Backed up +5+10 points', 'Hidden by an admin',
  ]);
  await waitFor(async () => expect(await readSaved('seenConfirmations:u1')).toEqual({ backed: 2, one: 1, same: 3, hidden: 4 }));
});

it('does not call old confirmations new when a hidden report is shown again', async () => {
  const withReport = (hidden) => ({ ...student, recent: [recent({ confirmations: 2, hidden })] });
  const board = { 'GET /leaderboard': { leaders: [] } };
  await saveAccount(withReport(true));
  await writeSaved('seenConfirmations:u1', { a: 2 });
  fakeServer({ ...board, 'GET /me': withReport(true) });
  const view = renderPage(<DashboardPage />, { path: '/dashboard' });
  await screen.findByText('Hidden by an admin');
  await waitFor(async () => expect(await readSaved('seenRewards:u1')).toBeDefined());
  view.unmount();

  await saveAccount(withReport(false));
  fakeServer({ ...board, 'GET /me': withReport(false) });
  renderPage(<DashboardPage />, { path: '/dashboard' });
  await screen.findByText('+10 points');
  await act(() => new Promise((resolve) => { setTimeout(resolve, 50); }));
  expect(screen.queryByText('New:')).not.toBeInTheDocument();
  expect(await readSaved('seenConfirmations:u1')).toEqual({ a: 2 });
});

it('marks nothing on the first visit after the update', async () => {
  const account = { ...student, recent: [recent({ confirmations: 2, bonus: 5 })] };
  await saveAccount(account);
  plainServer(account);
  renderPage(<DashboardPage />, { path: '/dashboard' });
  expect(await screen.findByText('Backed up +5')).toBeInTheDocument();
  await waitFor(async () => expect(await readSaved('seenConfirmations:u1')).toEqual({ a: 2 }));
  expect(screen.queryByText('New:')).not.toBeInTheDocument();
});

const deletePages = () => (
  <Routes>
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/login" element={<p>Login page</p>} />
  </Routes>
);

it('deletes the account after asking, with everything about the student on this phone', async () => {
  await saveTransit();
  await saveAccount();
  await db.outbox.bulkAdd([savedReport(), savedReport({ id: 'other', userId: 'u2' })]);
  await writeSaved('lastReport:u1', 1);
  await writeSaved('lastReport:u2', 2);
  const fetch = fakeServer({ 'GET /me': student, 'GET /leaderboard': { leaders: [] }, 'DELETE /me': { ok: true } });
  renderPage(deletePages(), { path: '/dashboard' });
  await userEvent.click(await screen.findByRole('button', { name: 'Delete my account' }));
  expect(requests(fetch, 'DELETE /me')).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: 'Delete for good' }));
  await screen.findByText('Login page');
  expect((await db.saved.toCollection().primaryKeys()).sort()).toEqual(['lastReport:u2', 'transit']);
  expect(await db.outbox.toCollection().primaryKeys()).toEqual(['other']);
});

it('keeps everything when the account cannot be deleted without a connection', async () => {
  await saveAccount();
  await db.outbox.add(savedReport());
  fakeServer({ 'GET /me': student, 'GET /leaderboard': { leaders: [] } });
  renderPage(deletePages(), { path: '/dashboard' });
  await userEvent.click(await screen.findByRole('button', { name: 'Delete my account' }));
  await userEvent.click(screen.getByRole('button', { name: 'Delete for good' }));
  await screen.findByText('You need a connection to delete your account.');
  expect(await readSaved('account')).toBeDefined();
  expect(await db.outbox.count()).toBe(1);
});
