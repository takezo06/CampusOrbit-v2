import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import SignupPage from '@/account/SignupPage';
import Layout from '@/app/Layout';
import { readSaved } from '@/lib/db';
import HomePage from '@/pages/HomePage';
import ReportPage from '@/reports/ReportPage';
import { saveAccount, saveTransit, student } from '@/test/fixtures';
import { fakeServer, renderPage } from '@/test/render';
import StopsPage from '@/transit/StopsPage';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, vi.fn()], updateServiceWorker: vi.fn() }),
}));

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

const Address = () => {
  const { pathname, search } = useLocation();
  return <output>{pathname + search}</output>;
};
const address = () => document.querySelector('output').textContent;

const app = () => (
  <>
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="stops" element={<StopsPage />} />
        <Route path="report" element={<ReportPage />} />
        <Route path="signup" element={<SignupPage />} />
        <Route path="admin" element={<h1>Admin</h1>} />
      </Route>
    </Routes>
    <Address />
  </>
);

const tip = (name) => screen.findByRole('dialog', { name });
const press = (name) => userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));

it('takes a guest from Home through Stops to a practice report', async () => {
  await saveTransit();
  fakeServer({});
  renderPage(app());
  await userEvent.click(await screen.findByRole('link', { name: 'See how it works' }));

  await waitFor(async () => expect(await tip('Where the jeep was last seen')).toHaveFocus());
  await press('Next');
  await tip('How long ago that was');
  expect(address()).toBe('/?tour=2');
  await press('Next');
  await waitFor(async () => expect(await tip('Check your stop')).toHaveFocus());
  expect(screen.getByRole('heading', { level: 1, name: 'Stops' })).toBeInTheDocument();
  await press('Next');
  expect(await tip('Seen a jeep? Tell the others')).toHaveAccessibleDescription(/this is practice/);
  await press('Try it');

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(address()).toBe('/report?practice=1');
  expect(screen.getByRole('button', { name: 'Send practice report' })).toBeInTheDocument();
  await waitFor(async () => expect(await readSaved('tourSeen')).toBe(true));
});

it('skips from any tip to sign-up, and does not invite again', async () => {
  await saveTransit();
  fakeServer({ 'GET /config': { googleClientId: '', devLogin: true } });
  renderPage(app(), { path: '/stops?tour=3' });
  await tip('Check your stop');
  await press('Skip to sign up');
  expect(await screen.findByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
  await userEvent.click(screen.getAllByRole('link', { name: 'Home' })[0]);
  await screen.findByRole('heading', { name: 'Where’s the jeep?' });
  await waitFor(() => expect(screen.queryByText('New here?')).not.toBeInTheDocument());
});

it('still explains the page when there are no sightings to point at', async () => {
  fakeServer({});
  renderPage(app(), { path: '/?tour=1' });
  expect(await tip('Where the jeep was last seen')).toBeInTheDocument();
});

it('dismisses the invitation for good', async () => {
  await saveTransit();
  fakeServer({});
  renderPage(app());
  await userEvent.click(await screen.findByRole('button', { name: 'Dismiss' }));
  await waitFor(() => expect(screen.queryByText('New here?')).not.toBeInTheDocument());
  expect(await readSaved('tourSeen')).toBe(true);
});

it('explains only this page from the help button, and Escape returns to it', async () => {
  await saveTransit();
  await saveAccount();
  fakeServer({ 'GET /me': student });
  renderPage(app(), { path: '/stops?open=1' });
  await waitFor(() => expect(screen.getAllByRole('link', { name: 'My account' }).length).toBeGreaterThan(0));
  const help = screen.getByRole('button', { name: 'Help with this page' });
  await userEvent.click(help);
  await tip('Check your stop');
  expect(screen.queryByRole('button', { name: 'Take the tour' })).not.toBeInTheDocument();
  await userEvent.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(help).toHaveFocus();
  expect(address()).toBe('/stops?open=1');
  expect(await readSaved('tourSeen')).toBeUndefined();
});

it('has no help button on admin pages', async () => {
  fakeServer({});
  renderPage(app(), { path: '/admin' });
  await screen.findByRole('heading', { name: 'Admin' });
  expect(screen.queryByRole('button', { name: 'Help with this page' })).not.toBeInTheDocument();
});

it('welcomes a student who has just joined until they dismiss it', async () => {
  const newcomer = { ...student, reportCount: 0 };
  await saveTransit();
  await saveAccount(newcomer);
  fakeServer({ 'GET /me': newcomer });
  renderPage(app(), { path: { pathname: '/', state: { welcome: true } } });
  expect(await screen.findByText('You’re in.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.queryByText('You’re in.')).not.toBeInTheDocument();
});
