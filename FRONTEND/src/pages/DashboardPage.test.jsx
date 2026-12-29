import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { expect, it } from 'vitest';
import { db } from '@/lib/db';
import { queryKeys } from '@/lib/queryKeys';
import { saveAccount, saveTransit, savedReport, student, admin } from '@/test/fixtures';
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

it('shows points, the leaderboard with yourself marked, and recent reports', async () => {
  await saveTransit();
  const withHidden = {
    ...student,
    recent: [{ id: 'h', plateNumber: 'VFK307', stopName: 'Gate 1', seenAt: Date.now(), points: 0, hidden: true }],
  };
  await saveAccount(withHidden);
  fakeServer({
    'GET /me': withHidden,
    'GET /leaderboard': { leaders: [{ rank: 1, name: 'Sam C.', points: 30, isYou: true }] },
  });
  renderPage(<DashboardPage />, { path: '/dashboard' });
  const board = await screen.findByRole('heading', { name: 'Top reporters' });
  expect(await within(board.parentElement).findByText(/Sam C\. \(you\)/)).toBeInTheDocument();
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
  expect(screen.queryByText(/hasn't been sent/)).not.toBeInTheDocument();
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
