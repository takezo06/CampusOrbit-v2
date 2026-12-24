import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { expect, it } from 'vitest';
import { db, writeSaved } from '@/lib/db';
import { fakeServer, renderPage } from '@/test/render';
import ReportPage from './ReportPage';
import DashboardPage from './DashboardPage';
import VehiclesPage from './VehiclesPage';

const stops = [
  { id: 1, name: 'Gate 1', description: '', lat: null, lng: null },
  { id: 2, name: 'Library', description: '', lat: null, lng: null },
];
const sighting = (overrides = {}) => ({
  id: 's1', stopId: 1, lat: null, lng: null, note: '', seenAt: Date.now() - 60_000, confirmations: 0, ...overrides,
});
const vehicle = (overrides = {}) => ({
  id: 1, plateNumber: 'VFK307', bodyNumber: '01', type: 'ikot', sightings: [sighting()], ...overrides,
});
const student = {
  user: { id: 'u1', name: 'Sam Reyes Cruz', email: 'sam@up.edu.ph', isAdmin: false },
  points: 30, level: 1, pointsToNextLevel: 70, reportCount: 1, recent: [],
};

async function seedTransit(vehicles = [vehicle()]) {
  await writeSaved('transit', { stops, vehicles, fetchedAt: Date.now(), clockOffset: 0 });
}
const seedAccount = (extra = {}) => writeSaved('account', { ...student, ...extra });
const transitRoute = (vehicles = [vehicle()]) => ({ serverTime: Date.now(), stops, vehicles });
const postsTo = (fetch, path) => fetch.mock.calls.filter(([url, init]) => init?.method === 'POST' && url === `/api${path}`);

it('shows the sightings page loading state before saved data arrives', () => {
  fakeServer({});
  renderPage(<VehiclesPage />);
  expect(screen.getByText('Loading sightings...')).toBeInTheDocument();
});

it('says so when nothing was ever downloaded', async () => {
  fakeServer({});
  renderPage(<VehiclesPage />);
  await screen.findByText('No sightings saved on this phone yet. Connect to the internet once to download them.');
});

it('says when no vehicles are running', async () => {
  await seedTransit([]);
  fakeServer({});
  renderPage(<VehiclesPage />);
  await screen.findByText('No vehicles are running in the pilot right now.');
});

it('shows a vehicle with no sightings yet', async () => {
  await seedTransit([vehicle({ sightings: [] })]);
  fakeServer({});
  renderPage(<VehiclesPage />);
  await screen.findByText('No sightings yet');
});

it('names a stop that is no longer in the list instead of crashing', async () => {
  await seedTransit([vehicle({ sightings: [sighting({ stopId: 99 })] })]);
  fakeServer({});
  renderPage(<VehiclesPage />);
  await screen.findByText('Unknown stop');
});

it('marks a sighting older than 30 minutes as old, with a text label', async () => {
  await seedTransit([vehicle({ sightings: [sighting({ seenAt: Date.now() - 45 * 60_000 })] })]);
  fakeServer({});
  renderPage(<VehiclesPage />);
  await screen.findByText('Old sighting');
  expect(screen.queryByRole('button', { name: 'I see it too' })).not.toBeInTheDocument();
});

it('shows saved sightings when there is no signal', async () => {
  await seedTransit();
  fakeServer({});
  renderPage(<VehiclesPage />);
  await screen.findByText('VFK307');
  expect(screen.getByText(/Updated/)).toBeInTheDocument();
});

it('lists earlier sightings under a disclosure', async () => {
  await seedTransit([vehicle({ sightings: [sighting(), sighting({ id: 's2', stopId: 2 })] })]);
  fakeServer({});
  renderPage(<VehiclesPage />);
  await screen.findByText('Earlier sightings');
});

it('confirms a sighting once and shows Confirmed', async () => {
  await seedTransit();
  await seedAccount({ recent: [] });
  const fetch = fakeServer({ 'GET /me': student, 'POST /sightings/s1/confirm': { confirmations: 1 } });
  renderPage(<VehiclesPage />);
  const button = await screen.findByRole('button', { name: 'I see it too' });
  await userEvent.click(button);
  await screen.findByRole('button', { name: 'Confirmed' });
  expect(postsTo(fetch, '/sightings/s1/confirm')).toHaveLength(1);
});

it('offers to confirm again when a newer sighting arrives', async () => {
  await seedTransit();
  await seedAccount();
  fakeServer({ 'GET /me': student, 'POST /sightings/s1/confirm': { confirmations: 1 } });
  renderPage(<VehiclesPage />);
  await userEvent.click(await screen.findByRole('button', { name: 'I see it too' }));
  await screen.findByRole('button', { name: 'Confirmed' });
  await seedTransit([vehicle({ sightings: [sighting({ id: 's2' }), sighting()] })]);
  await screen.findByRole('button', { name: 'I see it too' });
});

it('does not offer to confirm a student\'s own report', async () => {
  await seedTransit();
  await seedAccount({ recent: [{ id: 's1', plateNumber: 'VFK307', stopName: 'Gate 1', seenAt: Date.now(), points: 10, hidden: false }] });
  fakeServer({ 'GET /me': student });
  renderPage(<VehiclesPage />);
  await screen.findByText('VFK307');
  expect(screen.queryByRole('button', { name: 'I see it too' })).not.toBeInTheDocument();
});

it('sends a report and says it is live', async () => {
  await seedTransit();
  await seedAccount();
  const fetch = fakeServer({
    'GET /transit': transitRoute(),
    'POST /sightings': { status: 201, body: { id: 'x', seenAt: Date.now(), points: 10 } },
  });
  renderPage(<ReportPage />, { path: '/report' });
  await userEvent.selectOptions(await screen.findByLabelText('Stop'), '2');
  await userEvent.click(screen.getByRole('button', { name: 'Report sighting' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Thanks! Your sighting is live.'));
  const [body] = postsTo(fetch, '/sightings').map(([, init]) => JSON.parse(init.body));
  expect(body).toMatchObject({ vehicleId: 1, stopId: 2, note: '' });
});

it('saves a report on the phone when there is no signal', async () => {
  await seedTransit();
  await seedAccount();
  fakeServer({});
  renderPage(<ReportPage />, { path: '/report' });
  await userEvent.selectOptions(await screen.findByLabelText('Stop'), '1');
  await userEvent.click(screen.getByRole('button', { name: 'Report sighting' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved on your phone. It will be sent when you have signal.'));
  expect(await db.outbox.count()).toBe(1);
});

it('shows why the server refused a report', async () => {
  await seedTransit();
  await seedAccount();
  fakeServer({
    'GET /transit': transitRoute(),
    'POST /sightings': { status: 422, body: { error: { code: 'TOO_OLD', message: 'This report is more than 24 hours old.' } } },
  });
  renderPage(<ReportPage />, { path: '/report' });
  await userEvent.selectOptions(await screen.findByLabelText('Stop'), '1');
  await userEvent.click(screen.getByRole('button', { name: 'Report sighting' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Not accepted: This report is more than 24 hours old.'));
});

it('makes only one request when the button is clicked twice quickly', async () => {
  await seedTransit();
  await seedAccount();
  const fetch = fakeServer({
    'GET /transit': transitRoute(),
    'POST /sightings': { status: 201, body: { id: 'x', seenAt: Date.now(), points: 10 } },
  });
  renderPage(<ReportPage />, { path: '/report' });
  await userEvent.selectOptions(await screen.findByLabelText('Stop'), '1');
  const button = screen.getByRole('button', { name: 'Report sighting' });
  await userEvent.dblClick(button);
  await screen.findByRole('status', {}, { timeout: 2000 });
  await waitFor(() => expect(postsTo(fetch, '/sightings')).toHaveLength(1));
});

it('moves focus to the first missing choice', async () => {
  await seedTransit([vehicle(), vehicle({ id: 2, plateNumber: 'ABC123', bodyNumber: '02' })]);
  await seedAccount();
  fakeServer({ 'GET /transit': transitRoute([vehicle(), vehicle({ id: 2, plateNumber: 'ABC123', bodyNumber: '02' })]) });
  renderPage(<ReportPage />, { path: '/report' });
  await userEvent.click(await screen.findByRole('button', { name: 'Report sighting' }));
  expect(screen.getByLabelText('Vehicle')).toHaveFocus();
  expect(screen.getByLabelText('Vehicle')).toHaveAccessibleDescription('Choose a vehicle.');
});

it('disables the report button during the cooldown', async () => {
  await seedTransit();
  await seedAccount();
  await writeSaved('lastReport:u1', Date.now());
  fakeServer({});
  renderPage(<ReportPage />, { path: '/report' });
  const button = await screen.findByRole('button', { name: /You can report again in/ });
  expect(button).toBeDisabled();
});

it('asks a signed-out visitor to sign in', async () => {
  await seedTransit();
  fakeServer({});
  renderPage(<ReportPage />, { path: '/report' });
  expect(await screen.findByRole('link', { name: 'Sign in to report' })).toHaveAttribute('href', '/login');
});

it('lists waiting and refused reports and lets the student dismiss a refused one', async () => {
  await seedTransit();
  await seedAccount();
  await db.outbox.bulkAdd([
    { id: 'w', userId: 'u1', vehicleId: 1, stopId: 1, note: '', seenAt: Date.now() - 1000, state: 'pending', reason: '' },
    { id: 'r', userId: 'u1', vehicleId: 1, stopId: 2, note: '', seenAt: Date.now() - 2000, state: 'rejected', reason: 'Too soon.' },
  ]);
  fakeServer({ 'GET /me': student, 'GET /leaderboard': { leaders: [] } });
  renderPage(<DashboardPage />, { path: '/dashboard' });
  const waiting = await screen.findByRole('heading', { name: 'Waiting to send' });
  expect(waiting).toBeInTheDocument();
  expect(screen.getByText('Too soon.')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  await waitFor(() => expect(screen.queryByText('Too soon.')).not.toBeInTheDocument());
  expect(await db.outbox.get('w')).toBeDefined();
});

it('shows points, the leaderboard with yourself marked, and recent reports', async () => {
  await seedTransit();
  const withHidden = {
    ...student,
    recent: [{ id: 'h', plateNumber: 'VFK307', stopName: 'Gate 1', seenAt: Date.now(), points: 0, hidden: true }],
  };
  await seedAccount(withHidden);
  fakeServer({
    'GET /me': withHidden,
    'GET /leaderboard': { leaders: [{ rank: 1, name: 'Sam C.', points: 30, isYou: true }] },
  });
  renderPage(<DashboardPage />, { path: '/dashboard' });
  const board = await screen.findByRole('heading', { name: 'Top reporters' });
  expect(await within(board.parentElement).findByText(/Sam C\. \(you\)/)).toBeInTheDocument();
  expect(screen.getByText('Hidden by an admin')).toBeInTheDocument();
  expect(screen.getByRole('progressbar', { name: 'Progress to the next level' })).toHaveAttribute('value', '30');
});

it('warns before signing out with reports still waiting, and cancel keeps the student signed in', async () => {
  await seedTransit();
  await seedAccount();
  await db.outbox.add({ id: 'w', userId: 'u1', vehicleId: 1, stopId: 1, note: '', seenAt: Date.now(), state: 'pending', reason: '' });
  const fetch = fakeServer({ 'GET /me': student, 'GET /leaderboard': { leaders: [] }, 'POST /auth/sign-out': { ok: true } });
  renderPage(<DashboardPage />, { path: '/dashboard' });
  await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
  expect(screen.getByText(/1 report hasn't been sent/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByText(/hasn't been sent/)).not.toBeInTheDocument();
  expect(postsTo(fetch, '/auth/sign-out')).toHaveLength(0);
});

it('signs out and keeps the waiting reports on the phone', async () => {
  await seedTransit();
  await seedAccount();
  await db.outbox.add({ id: 'w', userId: 'u1', vehicleId: 1, stopId: 1, note: '', seenAt: Date.now(), state: 'pending', reason: '' });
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
  await seedTransit();
  await seedAccount();
  fakeServer({ 'GET /me': student, 'GET /leaderboard': { leaders: [] } });
  renderPage(<DashboardPage />, { path: '/dashboard' });
  await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
  await screen.findByText('You need a connection to sign out.');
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
