import { onlineManager } from '@tanstack/react-query';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { saveAccount, saveTransit, sighting, student, transit, vehicle } from '@/test/fixtures';
import { fakeServer, renderPage } from '@/test/render';
import { play } from '@/ui/motion';
import RefreshButton from './RefreshButton';
import VehicleList from './VehicleList';

vi.mock('@/ui/motion', () => ({ play: vi.fn(() => null), prefersReducedMotion: () => false }));

beforeEach(() => {
  play.mockClear();
});

/** The stop names of the cards that moved, in order, and of those whose age badge did. Movement outside the list is left out. */
const moved = () => {
  const inList = play.mock.calls.filter(([element]) => element.closest('li'));
  const stopOf = ([element]) => within(element.closest('li')).getAllByRole('heading')[0].textContent;
  const isBadge = ([element]) => element.querySelector('time') && !element.querySelector('h3');
  return { cards: inList.filter((call) => !isBadge(call)).map(stopOf), badges: inList.filter(isBadge).map(stopOf) };
};

/** Waits for the first cards and leaves out how they arrived, so that moved() has only what a change did. */
async function arrived(name) {
  await screen.findByRole('heading', { name });
  play.mockClear();
}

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

it('moves nothing when a refresh brings nothing new', async () => {
  const same = [vehicle(), vehicle({ id: 2, sightings: [sighting({ id: 's2', stopId: 2, seenAt: Date.now() - 120_000 })] })];
  await saveTransit(same, 5);
  fakeServer({ 'GET /transit': transit([same[0], { ...same[1], sightings: [{ ...same[1].sightings[0], confirmations: 3 }] }]) });
  renderPage(<LatestSightings />);
  await arrived('Library');
  await screen.findByText('Confirmed by 3 students');
  await userEvent.click(screen.getByRole('button', { name: 'Refresh' }));
  await screen.findByText('Sightings refreshed.');
  expect(moved()).toEqual({ cards: [], badges: [] });
});

it('slides in a new sighting and marks its age once', async () => {
  const first = sighting({ seenAt: Date.now() - 10 * 60_000 });
  const second = sighting({ id: 's2', stopId: 2, seenAt: Date.now() - 5 * 60_000 });
  const newest = sighting({ id: 's3', stopId: 1 });
  await saveTransit([vehicle({ sightings: [first] }), vehicle({ id: 2, sightings: [second] })], 5);
  renderPage(<LatestSightings />);
  await arrived('Library');

  await saveTransit([vehicle({ sightings: [newest, first] }), vehicle({ id: 2, sightings: [second] })]);
  await waitFor(() => expect(moved()).toEqual({ cards: ['Gate 1'], badges: ['Gate 1'] }));
  expect(screen.getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Gate 1', 'Library']);
});

it('does not mark an older sighting as new when the newest one is taken away', async () => {
  const older = sighting({ id: 's2', stopId: 2, seenAt: Date.now() - 5 * 60_000 });
  await saveTransit([vehicle({ sightings: [sighting(), older] })], 5);
  renderPage(<LatestSightings />);
  await arrived('Gate 1');
  await saveTransit([vehicle({ sightings: [older] })]);
  await screen.findByRole('heading', { name: 'Library' });
  expect(moved()).toEqual({ cards: [], badges: [] });

  // One newer than what is shown is new, even if it is older than the one taken away.
  await saveTransit([vehicle({ sightings: [sighting({ id: 's3', seenAt: Date.now() - 2 * 60_000 }), older] })]);
  await waitFor(() => expect(moved()).toEqual({ cards: ['Gate 1'], badges: ['Gate 1'] }));
});

it('brings in the newest card first, and from less far when someone comes back to Home', async () => {
  const older = vehicle({ sightings: [sighting({ seenAt: Date.now() - 10 * 60_000 })] });
  await saveTransit([older, vehicle({ id: 2, sightings: [sighting({ id: 's2', stopId: 2 })] })]);
  fakeServer({});
  vi.resetModules(); // As when the app has just been opened
  const { default: HomePage } = await import('@/pages/HomePage');
  const { play } = await import('@/ui/motion');
  const { unmount } = renderPage(<HomePage />);
  await screen.findByRole('heading', { name: 'Library' });
  expect(play.mock.calls.map(([card]) => within(card).getAllByRole('heading')[0].textContent)).toEqual(['Library', 'Gate 1']);
  const [newest, next] = play.mock.calls.map(([, , { delay }]) => delay);
  expect(next).toBeGreaterThan(newest);
  const { duration } = play.mock.calls[0][2];

  unmount();
  play.mockClear();
  renderPage(<HomePage />);
  await screen.findByRole('heading', { name: 'Library' });
  expect(play).toHaveBeenCalledTimes(2);
  expect(play.mock.calls[0][2].duration).toBeLessThan(duration);
  expect(play.mock.calls[0][2].delay).toBe(0); // Only the skeleton of the first visit is worth waiting for
});
