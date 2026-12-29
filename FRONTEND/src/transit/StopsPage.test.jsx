import { onlineManager } from '@tanstack/react-query';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import { writeSaved } from '@/lib/db';
import { saveAccount, stopSighting, stops, student } from '@/test/fixtures';
import { fakeServer, renderPage, requests } from '@/test/render';
import StopsPage from './StopsPage';

const MIN = 60_000;
const [gate, library] = stops;

const saveStops = (saved) => writeSaved('transit', { stops: saved, vehicles: [], fetchedAt: Date.now(), clockOffset: 0 });

/** Sightings numbered from the newest: id n1 was seen 1 minute ago. */
const numbered = (from, to) =>
  Array.from({ length: to - from + 1 }, (_, i) => stopSighting({ id: `n${from + i}`, plateNumber: `JEEP${from + i}`, seenAt: Date.now() - (from + i) * MIN }));

const Address = () => <output>{useLocation().search}</output>;
const show = (path = '/stops') => renderPage(<><StopsPage /><Address /></>, { path });
const stopNamed = async (name) => (await screen.findByRole('heading', { level: 2, name })).closest('li');
const plates = (stop) => within(stop).getAllByRole('heading', { level: 3, hidden: true }).map((heading) => heading.textContent);

afterEach(() => onlineManager.setOnline(true));

it('lists every stop with the newest sighting first and empty stops last', async () => {
  await saveStops([gate, { ...library, sightings: [stopSighting()] }, { ...gate, id: 3, name: 'Basak', sightings: [stopSighting({ id: 's0', seenAt: Date.now() })] }]);
  fakeServer({});
  show();
  await stopNamed('Gate 1');
  expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual(['Basak', 'Library', 'Gate 1']);
  expect(within(await stopNamed('Gate 1')).getByText('No sightings yet')).toBeInTheDocument();
  expect((await stopNamed('Gate 1')).querySelector('details')).toBeNull();
});

it('shows every detail of a sighting, however old, and no way to change it', async () => {
  const seenAt = Date.UTC(2024, 0, 5, 6, 10);
  await saveStops([{ ...library, sightings: [stopSighting({ seenAt, note: 'Almost full', confirmations: 2 })] }]);
  await saveAccount();
  fakeServer({ 'GET /me': student });
  show('/stops?open=2');
  const stop = await stopNamed('Library');
  expect(stop.querySelector('details').open).toBe(true);
  expect(plates(stop)).toEqual(['VFK307']);
  expect(within(stop).getByText(/^Body no\. 01/)).toBeInTheDocument();
  expect(within(stop).getByText(/^Jan 5, 2024, 2:10/)).toBeInTheDocument();
  expect(within(stop).getByText('Almost full')).toBeInTheDocument();
  expect(within(stop).getByText('Confirmed by 2 students')).toBeInTheDocument();
  expect(within(stop).getAllByText('Old sighting').length).toBeGreaterThan(0);
  expect(within(stop).queryByRole('button')).not.toBeInTheDocument();
});

it('starts closed and keeps the open stops in the address', async () => {
  const user = userEvent.setup();
  await saveStops([{ ...gate, sightings: [stopSighting()] }, { ...library, sightings: [stopSighting({ id: 's2' })] }]);
  fakeServer({});
  show();
  const details = [(await stopNamed('Gate 1')).querySelector('details'), (await stopNamed('Library')).querySelector('details')];
  expect(details.map(({ open }) => open)).toEqual([false, false]);
  await user.click(details[0].querySelector('summary'));
  await screen.findByText('?open=1');
  await user.click(details[1].querySelector('summary'));
  await screen.findByText('?open=1&open=2');
  expect(details.map(({ open }) => open)).toEqual([true, true]);
  await user.click(details[0].querySelector('summary'));
  await screen.findByText('?open=2');
  expect(details.map(({ open }) => open)).toEqual([false, true]);
});

it('loads the full history page by page and continues from the first new sighting', async () => {
  const user = userEvent.setup();
  await saveStops([{ ...library, sightings: numbered(1, 5), hasMore: true }]);
  const fetch = fakeServer({
    'GET /stops/2/sightings': { sightings: numbered(1, 20), nextBefore: 'n20' },
    'GET /stops/2/sightings?before=n20': { sightings: numbered(21, 23), nextBefore: null },
  });
  show('/stops?open=2');
  const stop = await stopNamed('Library');
  expect(within(stop).getByText(/5\+ sightings/)).toBeInTheDocument();
  expect(plates(stop)).toHaveLength(5);
  expect(requests(fetch, 'GET /stops/2/sightings')).toHaveLength(0);

  await user.click(within(stop).getByRole('button', { name: 'Show more' }));
  await waitFor(() => expect(plates(stop)).toHaveLength(20));
  expect(within(stop).getByRole('heading', { name: 'JEEP6' })).toHaveFocus();

  await user.click(within(stop).getByRole('button', { name: 'Show more' }));
  await waitFor(() => expect(plates(stop)).toEqual(numbered(1, 23).map((sighting) => sighting.plateNumber)));
  expect(within(stop).getByRole('heading', { name: 'JEEP21' })).toHaveFocus();
  expect(within(stop).queryByRole('button')).not.toBeInTheDocument();
  expect(within(stop).getByText('More sightings loaded.')).toHaveAttribute('role', 'status');
});

it('loses no sighting when new ones arrive after Show more', async () => {
  const user = userEvent.setup();
  await saveStops([{ ...library, sightings: numbered(2, 6), hasMore: true }]);
  const routes = { 'GET /stops/2/sightings': { sightings: numbered(2, 8), nextBefore: null } };
  const fetch = fakeServer(routes);
  show('/stops?open=2');
  const stop = await stopNamed('Library');
  await user.click(within(stop).getByRole('button', { name: 'Show more' }));
  await waitFor(() => expect(plates(stop)).toHaveLength(7));

  routes['GET /stops/2/sightings'] = { sightings: numbered(1, 8), nextBefore: null };
  await act(() => saveStops([{ ...library, sightings: numbered(1, 5), hasMore: true }]));
  await waitFor(() => expect(plates(stop)).toEqual(numbered(1, 8).map((sighting) => sighting.plateNumber)));
  await waitFor(() => expect(requests(fetch, 'GET /stops/2/sightings')).toHaveLength(2));
});

it('says why older sightings did not load, and tries again', async () => {
  const user = userEvent.setup();
  await saveStops([{ ...library, sightings: numbered(1, 5), hasMore: true }]);
  const routes = {};
  fakeServer(routes);
  show('/stops?open=2');
  const stop = await stopNamed('Library');
  await user.click(within(stop).getByRole('button', { name: 'Show more' }));
  expect(await within(stop).findByRole('alert')).toHaveTextContent("Can't reach CampusOrbit right now.");
  expect(plates(stop)).toHaveLength(5);

  routes['GET /stops/2/sightings'] = { sightings: numbered(1, 7), nextBefore: null };
  await user.click(within(stop).getByRole('button', { name: 'Show more' }));
  await waitFor(() => expect(plates(stop)).toHaveLength(7));
  expect(within(stop).queryByRole('alert')).not.toBeInTheDocument();
});

it('waits for signal and then loads by itself, without taking the focus back', async () => {
  const user = userEvent.setup();
  await saveStops([{ ...library, sightings: numbered(1, 5), hasMore: true }]);
  fakeServer({ 'GET /stops/2/sightings': { sightings: numbered(1, 7), nextBefore: null } });
  onlineManager.setOnline(false);
  show('/stops?open=2');
  const stop = await stopNamed('Library');
  await user.click(within(stop).getByRole('button', { name: 'Show more' }));
  await within(stop).findByText('Older sightings will load when you’re back online.');
  const summary = stop.querySelector('summary');
  act(() => { summary.tabIndex = 0; summary.focus(); });
  act(() => onlineManager.setOnline(true));
  await waitFor(() => expect(plates(stop)).toHaveLength(7));
  expect(summary).toHaveFocus();
});

it('does not say a stop is empty when its sightings were never downloaded', async () => {
  // Saved by the version before this page existed.
  await saveStops([{ id: 1, name: 'Gate 1', description: '', lat: null, lng: null }]);
  fakeServer({});
  show();
  await screen.findByText('Connect to the internet once to download sightings.');
  expect(screen.queryByText('No sightings yet')).not.toBeInTheDocument();
});

it('says when there are no stops', async () => {
  await saveStops([]);
  fakeServer({});
  show();
  await screen.findByText('No stops are in use right now.');
});
