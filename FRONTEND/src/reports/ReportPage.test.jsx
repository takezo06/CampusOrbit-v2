import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, onTestFinished, vi } from 'vitest';
import { db, writeSaved } from '@/lib/db';
import { saveAccount, saveTransit, student, transit, vehicle } from '@/test/fixtures';
import { useRewards } from '@/rewards/useRewards';
import { fakeServer, renderPage, requests } from '@/test/render';
import { cooldownLeft, UNDO_MS } from './outbox';
import ReportPage from './ReportPage';
import ReportPill from './ReportPill';

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

const reportPage = () => <><ReportPage /><ReportPill userId="u1" /></>;
const Total = () => <p>{useRewards()?.points} points</p>;
const afterUndoTime = { timeout: UNDO_MS + 2000 };
const live = { 'GET /transit': transit(), 'POST /sightings': { status: 201, body: { id: 'x', seenAt: Date.now(), points: 10 } } };

async function sendReport(stop = 'Library') {
  await userEvent.click(await screen.findByRole('radio', { name: stop }));
  await userEvent.dblClick(screen.getByRole('button', { name: 'Report sighting' }));
}

it('offers Undo first, then sends the report once', async () => {
  await saveTransit();
  await saveAccount();
  const fetch = fakeServer(live);
  renderPage(reportPage(), { path: '/report' });
  await sendReport();
  expect(await screen.findByRole('status')).toHaveTextContent('Sighting reported');
  expect(screen.getByRole('status')).toHaveFocus();
  expect(requests(fetch, 'POST /sightings')).toHaveLength(0);

  await waitFor(() => expect(requests(fetch, 'POST /sightings')).toMatchObject([{ vehicleId: 1, stopId: 2, note: '' }]), afterUndoTime);
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument());
  expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
  expect(await db.outbox.count()).toBe(0);
}, UNDO_MS + 7000);

it('brings the button above the message once a report is sent, but not when a choice is missing', async () => {
  await saveTransit();
  await saveAccount();
  fakeServer({ ...live, 'GET /me': student });
  const scrolled = vi.fn();
  HTMLElement.prototype.scrollIntoView = function scroll() { scrolled(this); };
  onTestFinished(() => { delete HTMLElement.prototype.scrollIntoView; });
  renderPage(<ReportPage />);
  const button = await screen.findByRole('button', { name: 'Report sighting' });
  await userEvent.click(button);
  expect(scrolled).not.toHaveBeenCalledWith(button);
  await userEvent.click(screen.getByRole('radio', { name: 'Library' }));
  await userEvent.click(button);
  expect(scrolled).toHaveBeenCalledWith(button);
});

it('takes a report back and lets the student report again', async () => {
  await saveTransit();
  await saveAccount();
  const fetch = fakeServer(live);
  renderPage(reportPage(), { path: '/report' });
  await sendReport();
  await userEvent.click(await screen.findByRole('button', { name: 'Undo' }));
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument());
  expect(await db.outbox.count()).toBe(0);
  expect(await cooldownLeft('u1')).toBe(0);
  expect(await screen.findByRole('button', { name: 'Report sighting' })).toBeEnabled();
  expect(requests(fetch, 'POST /sightings')).toHaveLength(0);
});

const earnedToday = (points) => ({ ...student, serverTime: Date.now(), today: { points, confirmPoints: 0, lastPaidConfirmAt: null } });

it.each([
  [0, '+10 points', '40 points'],
  [94, '+6 points', '36 points'],
  [100, 'Daily points reached', '30 points'],
])('after %i points today, says %s at the tap and Undo takes it back', async (points, message, total) => {
  await saveTransit();
  await saveAccount(earnedToday(points));
  fakeServer({});
  renderPage(<>{reportPage()}<Total /></>, { path: '/report' });
  await screen.findByText('30 points');
  await sendReport();
  expect(await screen.findByRole('status')).toHaveTextContent(message);
  expect(await screen.findByText(total)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
  expect(await screen.findByText('30 points')).toBeInTheDocument();
});

it('vibrates once when a report is saved, and not when it is refused', async () => {
  const vibrate = vi.fn();
  vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { vibrate }));
  await saveTransit();
  await saveAccount();
  fakeServer({});
  renderPage(reportPage(), { path: '/report' });
  await userEvent.click(await screen.findByRole('button', { name: 'Report sighting' }));
  expect(vibrate).not.toHaveBeenCalled();
  await sendReport();
  await screen.findByRole('status');
  expect(vibrate).toHaveBeenCalledOnce();
});

it('keeps a report on the phone when there is no signal, and says so', async () => {
  await saveTransit();
  await saveAccount();
  fakeServer({});
  renderPage(reportPage(), { path: '/report' });
  await sendReport('Gate 1');
  await screen.findByText('It will be sent when you have signal.');
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument(), afterUndoTime);
  expect(await db.outbox.count()).toBe(1);
}, UNDO_MS + 7000);

it('keeps the note when the last vehicle is switched off for a while', async () => {
  await saveTransit();
  await saveAccount();
  fakeServer({});
  renderPage(<ReportPage />, { path: '/report' });
  await userEvent.type(await screen.findByLabelText('Note (optional)'), 'full');
  await saveTransit([]);
  await screen.findByText('No vehicles are running in the pilot right now.');
  await saveTransit();
  expect(await screen.findByLabelText('Note (optional)')).toHaveValue('full');
});

it('moves focus to the first missing choice', async () => {
  const both = [vehicle(), vehicle({ id: 2, plateNumber: 'ABC123', bodyNumber: '02' })];
  await saveTransit(both);
  await saveAccount();
  fakeServer({ 'GET /transit': transit(both) });
  renderPage(<ReportPage />, { path: '/report' });
  await userEvent.click(await screen.findByRole('button', { name: 'Report sighting' }));
  expect(screen.getByRole('radio', { name: 'VFK307' })).toHaveFocus();
  expect(screen.getByRole('radiogroup', { name: 'Vehicle' })).toHaveAccessibleDescription('Choose a vehicle.');

  await userEvent.click(screen.getByRole('radio', { name: 'ABC123' }));
  await userEvent.click(screen.getByRole('button', { name: 'Report sighting' }));
  expect(screen.getByRole('radio', { name: 'Gate 1' })).toHaveFocus();
  expect(screen.getByRole('radiogroup', { name: 'Stop' })).toHaveAccessibleDescription('Choose a stop.');
});

it('can be used with only the keyboard', async () => {
  await saveTransit();
  await saveAccount();
  fakeServer(live);
  renderPage(reportPage(), { path: '/report' });
  (await screen.findByRole('radio', { name: 'Gate 1' })).focus();
  await userEvent.keyboard('{ArrowDown}');
  expect(screen.getByRole('radio', { name: 'Library' })).toBeChecked();
  screen.getByRole('button', { name: 'Report sighting' }).focus();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(screen.getByRole('status')).toHaveFocus());
  expect(await db.outbox.toArray()).toMatchObject([{ stopId: 2 }]);
  await userEvent.tab();
  expect(screen.getByRole('button', { name: 'Undo' })).toHaveFocus();
});

it('disables the report button during the cooldown', async () => {
  await saveTransit();
  await saveAccount();
  await writeSaved('lastReport:u1', Date.now());
  fakeServer({});
  renderPage(<ReportPage />, { path: '/report' });
  const button = await screen.findByRole('button', { name: /You can report again in/ });
  expect(button).toBeDisabled();
});

it('asks a guest to sign up, and offers practice first', async () => {
  await saveTransit();
  fakeServer({});
  renderPage(<ReportPage />, { path: '/report' });
  expect(await screen.findByRole('link', { name: 'Sign up to report' })).toHaveAttribute('href', '/signup?from=report');
  expect(screen.getByRole('link', { name: 'Practise first' })).toHaveAttribute('href', '/report?practice=1');
});

it('lets a guest practise a report without saving or sending anything', async () => {
  await saveTransit();
  const fetch = fakeServer(live);
  renderPage(<ReportPage />, { path: '/report?practice=1' });
  await userEvent.click(await screen.findByRole('radio', { name: 'Library' }));
  await userEvent.type(screen.getByLabelText('Note (optional)'), 'full');
  await userEvent.click(screen.getByRole('button', { name: 'Send practice report' }));

  expect(await screen.findByRole('heading', { name: 'That’s all it takes' })).toHaveFocus();
  expect(screen.getByText('Library')).toBeInTheDocument();
  expect(screen.getByText('VFK307')).toBeInTheDocument();
  expect(screen.getByText('full')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Sign up to report for real' })).toHaveAttribute('href', '/signup');
  expect(await db.outbox.count()).toBe(0);
  expect((await db.saved.toArray()).filter(({ key }) => key.startsWith('lastReport'))).toEqual([]);
  expect(requests(fetch, 'POST /sightings')).toHaveLength(0);
});

it('gives a signed-in student the real form, even at the practice address', async () => {
  await saveTransit();
  await saveAccount();
  fakeServer({});
  renderPage(<ReportPage />, { path: '/report?practice=1' });
  expect(await screen.findByRole('button', { name: 'Report sighting' })).toBeInTheDocument();
  expect(screen.queryByText(/This is practice/)).not.toBeInTheDocument();
});
