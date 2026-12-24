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
  await userEvent.selectOptions(await screen.findByLabelText('Stop'), '2');
  await userEvent.click(screen.getByRole('button', { name: 'Report sighting' }));
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Thanks! Your sighting is live.'));
  expect(requests(fetch, 'POST /sightings')).toMatchObject([{ vehicleId: 1, stopId: 2, note: '' }]);
});

it('saves a report on the phone when there is no signal', async () => {
  await saveTransit();
  await saveAccount();
  fakeServer({});
  renderPage(<ReportPage />, { path: '/report' });
  await userEvent.selectOptions(await screen.findByLabelText('Stop'), '1');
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
  await userEvent.selectOptions(await screen.findByLabelText('Stop'), '1');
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
  await userEvent.selectOptions(await screen.findByLabelText('Stop'), '1');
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
  await saveTransit([vehicle(), vehicle({ id: 2, plateNumber: 'ABC123', bodyNumber: '02' })]);
  await saveAccount();
  fakeServer({ 'GET /transit': transit([vehicle(), vehicle({ id: 2, plateNumber: 'ABC123', bodyNumber: '02' })]) });
  renderPage(<ReportPage />, { path: '/report' });
  await userEvent.click(await screen.findByRole('button', { name: 'Report sighting' }));
  expect(screen.getByLabelText('Vehicle')).toHaveFocus();
  expect(screen.getByLabelText('Vehicle')).toHaveAccessibleDescription('Choose a vehicle.');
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
