import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { saveAccount, saveTransit, sighting, student, vehicle } from '@/test/fixtures';
import { fakeServer, renderPage, requests } from '@/test/render';
import VehicleList from './VehicleList';

it('confirms a sighting once and shows Confirmed', async () => {
  await saveTransit();
  await saveAccount();
  const fetch = fakeServer({ 'GET /me': student, 'POST /sightings/s1/confirm': { confirmations: 1, points: 2 } });
  renderPage(<VehicleList />);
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
  fakeServer({ 'GET /me': student, 'POST /sightings/s1/confirm': { confirmations: 1, points: 2 } });
  renderPage(<VehicleList />);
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
  renderPage(<VehicleList />);
  // Only the other vehicle's sighting can be confirmed.
  expect(await screen.findAllByRole('button', { name: 'I see it too' })).toHaveLength(1);
});
