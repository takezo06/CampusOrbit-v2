import { onlineManager } from '@tanstack/react-query';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { saveAccount, saveTransit, sighting, student, transit, vehicle } from '@/test/fixtures';
import { fakeServer, renderPage, requests } from '@/test/render';
import RefreshButton from './RefreshButton';
import TimesPage from './TimesPage';
import VehicleList from './VehicleList';

const LatestSightings = () => <><RefreshButton /><VehicleList /></>;

it('shows the sightings page loading state before saved data arrives', () => {
  fakeServer({});
  renderPage(<LatestSightings />);
  expect(screen.getByText('Loading sightings…')).toBeInTheDocument();
});

it('says so when nothing was ever downloaded', async () => {
  fakeServer({});
  renderPage(<LatestSightings />);
  await screen.findByText('No sightings saved on this phone yet. Connect to the internet once to download them.');
});

it('says when no vehicles are running', async () => {
  await saveTransit([]);
  fakeServer({});
  renderPage(<LatestSightings />);
  await screen.findByText('No vehicles are running in the pilot right now.');
});

it('shows a vehicle with no sightings yet', async () => {
  await saveTransit([vehicle({ sightings: [] })]);
  fakeServer({});
  renderPage(<LatestSightings />);
  await screen.findByText('No sightings yet');
});

it('names a stop that is no longer in the list instead of crashing', async () => {
  await saveTransit([vehicle({ sightings: [sighting({ stopId: 99 })] })]);
  fakeServer({});
  renderPage(<LatestSightings />);
  await screen.findByText('Unknown stop');
});

it('marks a sighting older than 30 minutes as old and does not offer to confirm it', async () => {
  const old = sighting({ id: 'old', seenAt: Date.now() - 45 * 60_000 });
  await saveTransit([vehicle({ sightings: [old] }), vehicle({ id: 2, sightings: [sighting()] })]);
  await saveAccount();
  fakeServer({ 'GET /me': student });
  renderPage(<LatestSightings />);
  // Only the other vehicle's recent sighting can be confirmed.
  expect(await screen.findAllByRole('button', { name: 'I see it too' })).toHaveLength(1);
  expect(screen.getAllByText('Old sighting')).toHaveLength(1);
});

it('shows saved sightings when there is no signal', async () => {
  await saveTransit();
  fakeServer({});
  renderPage(<LatestSightings />);
  await screen.findByText('VFK307');
  expect(screen.getByText(/Updated/)).toBeInTheDocument();
});

it('lists earlier sightings under a disclosure', async () => {
  await saveTransit([vehicle({ sightings: [sighting(), sighting({ id: 's2', stopId: 2 })] })]);
  fakeServer({});
  renderPage(<LatestSightings />);
  expect(await screen.findByText(/^Library, /)).toBeInTheDocument();
});

it('confirms a sighting once and shows Confirmed', async () => {
  await saveTransit();
  await saveAccount();
  const fetch = fakeServer({ 'GET /me': student, 'POST /sightings/s1/confirm': { confirmations: 1 } });
  renderPage(<LatestSightings />);
  const button = await screen.findByRole('button', { name: 'I see it too' });
  await userEvent.click(button);
  const confirmed = await screen.findByRole('button', { name: 'Confirmed' });
  expect(confirmed).toHaveFocus();
  await userEvent.click(confirmed);
  expect(requests(fetch, 'POST /sightings/s1/confirm')).toHaveLength(1);
});

it('offers to confirm again when a newer sighting arrives', async () => {
  await saveTransit();
  await saveAccount();
  fakeServer({ 'GET /me': student, 'POST /sightings/s1/confirm': { confirmations: 1 } });
  renderPage(<LatestSightings />);
  await userEvent.click(await screen.findByRole('button', { name: 'I see it too' }));
  await screen.findByRole('button', { name: 'Confirmed' });
  await saveTransit([vehicle({ sightings: [sighting({ id: 's2' }), sighting()] })]);
  await screen.findByRole('button', { name: 'I see it too' });
});

it("does not offer to confirm a student's own report", async () => {
  const author = { ...student, recent: [{ id: 's1', plateNumber: 'VFK307', stopName: 'Gate 1', seenAt: Date.now(), points: 10, hidden: false }] };
  await saveTransit([vehicle(), vehicle({ id: 2, sightings: [sighting({ id: 's2' })] })]);
  await saveAccount(author);
  fakeServer({ 'GET /me': author });
  renderPage(<LatestSightings />);
  // Only the other vehicle's sighting can be confirmed.
  expect(await screen.findAllByRole('button', { name: 'I see it too' })).toHaveLength(1);
});

it('says that a refresh finished', async () => {
  await saveTransit();
  fakeServer({ 'GET /transit': transit() });
  renderPage(<LatestSightings />);
  await userEvent.click(await screen.findByRole('button', { name: 'Refresh' }));
  expect(await screen.findByText('Sightings refreshed.')).toHaveAttribute('role', 'status');
});

it('says that a refresh failed and keeps the saved sightings', async () => {
  await saveTransit();
  fakeServer({});
  renderPage(<LatestSightings />);
  await userEvent.click(await screen.findByRole('button', { name: 'Refresh' }));
  expect(await screen.findByText('Could not refresh. Showing the sightings saved on this phone.')).toHaveAttribute('role', 'status');
  expect(screen.getByText('VFK307')).toBeInTheDocument();
});

it('says at once that it cannot refresh when the phone has no signal', async () => {
  await saveTransit();
  fakeServer({});
  onlineManager.setOnline(false);
  try {
    renderPage(<LatestSightings />);
    await userEvent.click(await screen.findByRole('button', { name: 'Refresh' }));
    expect(await screen.findByText('Could not refresh. Showing the sightings saved on this phone.')).toHaveAttribute('role', 'status');
  } finally {
    onlineManager.setOnline(true);
  }
});

it('lists usual hours only for stops that have them', async () => {
  await saveTransit();
  fakeServer({ 'GET /usual-times': { usualTimes: [{ stopId: 2, hour: 8, daysSeen: 3 }, { stopId: 2, hour: 13, daysSeen: 4 }] } });
  renderPage(<TimesPage />);
  await screen.findByText('8 AM');
  expect(screen.getByText('1 PM')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Library' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Gate 1' })).not.toBeInTheDocument();
});

it('puts the newest sighting first', async () => {
  const older = vehicle({ sightings: [sighting({ seenAt: Date.now() - 10 * 60_000 })] });
  await saveTransit([older, vehicle({ id: 2, sightings: [sighting({ id: 's2', stopId: 2 })] })]);
  fakeServer({});
  renderPage(<LatestSightings />);
  await screen.findByRole('heading', { name: 'Library' });
  expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Library', 'Gate 1']);
});

it('says when every sighting is old, and asks for a report', async () => {
  await saveTransit([vehicle({ sightings: [sighting({ seenAt: Date.now() - 45 * 60_000 })] })]);
  fakeServer({});
  renderPage(<LatestSightings />);
  const card = (await screen.findByRole('heading', { name: 'No recent sightings' })).closest('li');
  expect(within(card).getByRole('link', { name: 'Report a sighting' })).toHaveAttribute('href', '/report');
});
