import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { db, writeSaved } from '@/lib/db';
import { saveAccount, saveTransit, savedReport, transit, vehicle } from '@/test/fixtures';
import { fakeServer, renderPage, requests } from '@/test/render';
import ReportPage from './ReportPage';

it('sends a report and says it is live', async () => {
  await saveTransit();
  await saveAccount();
  const fetch = fakeServer({
    'GET /transit': transit(),
    'POST /sightings': { status: 201, body: { id: 'x', seenAt: Date.now(), points: 10 } },
  });
  renderPage(<ReportPage />, { path: '/report' });
  await userEvent.click(await screen.findByRole('radio', { name: 'Library' }));
  await userEvent.click(screen.getByRole('button', { name: 'Report sighting' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Thanks! Your sighting is live.'));
  expect(requests(fetch, 'POST /sightings')).toMatchObject([{ vehicleId: 1, stopId: 2, note: '' }]);
});

it('saves a report on the phone when there is no signal', async () => {
  await saveTransit();
  await saveAccount();
  fakeServer({});
  renderPage(<ReportPage />, { path: '/report' });
  await userEvent.click(await screen.findByRole('radio', { name: 'Gate 1' }));
  await userEvent.click(screen.getByRole('button', { name: 'Report sighting' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved on your phone. It will be sent when you have signal.'));
  expect(await db.outbox.count()).toBe(1);
});

it('shows why the server refused a report', async () => {
  await saveTransit();
  await saveAccount();
  // An older refusal must not be shown as the reason for this one.
  await db.outbox.add(savedReport({ state: 'rejected', reason: 'Too soon.', seenAt: Date.now() + 60_000 }));
  fakeServer({
    'GET /transit': transit(),
    'POST /sightings': { status: 422, body: { error: { code: 'TOO_OLD', message: 'This report is more than 24 hours old.' } } },
  });
  renderPage(<ReportPage />, { path: '/report' });
  await userEvent.click(await screen.findByRole('radio', { name: 'Gate 1' }));
  await userEvent.click(screen.getByRole('button', { name: 'Report sighting' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Not accepted: This report is more than 24 hours old.'));
});

it('makes only one request when the button is clicked twice quickly', async () => {
  await saveTransit();
  await saveAccount();
  const fetch = fakeServer({
    'GET /transit': transit(),
    'POST /sightings': { status: 201, body: { id: 'x', seenAt: Date.now(), points: 10 } },
  });
  renderPage(<ReportPage />, { path: '/report' });
  await userEvent.click(await screen.findByRole('radio', { name: 'Gate 1' }));
  const button = screen.getByRole('button', { name: 'Report sighting' });
  await userEvent.dblClick(button);
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Thanks! Your sighting is live.'));
  expect(requests(fetch, 'POST /sightings')).toHaveLength(1);
});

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

it('lets the arrow keys choose a stop, and focuses the result', async () => {
  await saveTransit();
  await saveAccount();
  const fetch = fakeServer({
    'GET /transit': transit(),
    'POST /sightings': { status: 201, body: { id: 'x', seenAt: Date.now(), points: 10 } },
  });
  renderPage(<ReportPage />, { path: '/report' });
  (await screen.findByRole('radio', { name: 'Gate 1' })).focus();
  await userEvent.keyboard('{ArrowDown}');
  expect(screen.getByRole('radio', { name: 'Library' })).toBeChecked();
  screen.getByRole('button', { name: 'Report sighting' }).focus();
  await userEvent.keyboard('{Enter}');
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Thanks! Your sighting is live.'));
  expect(screen.getByRole('status')).toHaveFocus();
  expect(requests(fetch, 'POST /sightings')).toMatchObject([{ stopId: 2 }]);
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

it('asks a signed-out visitor to sign in', async () => {
  await saveTransit();
  fakeServer({});
  renderPage(<ReportPage />, { path: '/report' });
  expect(await screen.findByRole('link', { name: 'Sign in to report' })).toHaveAttribute('href', '/login');
});
