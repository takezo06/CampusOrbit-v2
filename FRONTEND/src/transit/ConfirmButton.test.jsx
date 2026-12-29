import { onlineManager } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, onTestFinished } from 'vitest';
import { readSaved } from '@/lib/db';
import { useRewards } from '@/rewards/useRewards';
import { saveAccount, saveTransit, sighting, student, transit, vehicle } from '@/test/fixtures';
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

const Total = () => <p>{useRewards()?.points} points</p>;
/** A server whose answer to the confirmation waits until it is released. */
function slowServer(routes) {
  let answer;
  const fetch = fakeServer({ ...routes, 'POST /sightings/s1/confirm': () => new Promise((resolve) => { answer = resolve; }) });
  return { fetch, answer: (result) => answer(result) };
}

it('counts the confirmation and its points at the tap, before the server answers', async () => {
  await saveTransit([vehicle({ sightings: [sighting({ confirmations: 1 })] })]);
  await saveAccount();
  slowServer({ 'GET /me': student });
  renderPage(<><VehicleList /><Total /></>);
  await userEvent.click(await screen.findByRole('button', { name: 'I see it too' }));
  expect(screen.getByRole('button', { name: 'Confirmed' })).toBeInTheDocument();
  expect(screen.getByText('+2 points')).toBeInTheDocument();
  expect(await screen.findByText('Confirmed by 2 students')).toBeInTheDocument();
  expect(await screen.findByText('32 points')).toBeInTheDocument();
});

it('puts everything back when confirming fails, and says why', async () => {
  await saveTransit();
  await saveAccount();
  const { fetch, answer } = slowServer({ 'GET /me': student });
  renderPage(<><VehicleList /><Total /></>);
  await userEvent.click(await screen.findByRole('button', { name: 'I see it too' }));
  await screen.findByText('Confirmed by 1 student');
  await waitFor(() => expect(requests(fetch, 'POST /sightings/s1/confirm')).toHaveLength(1));
  answer({ status: 422, body: { error: { code: 'TOO_OLD', message: 'This sighting is too old to confirm.' } } });
  expect(await screen.findByRole('alert')).toHaveTextContent('This sighting is too old to confirm.');
  await waitFor(() => expect(screen.queryByText(/Confirmed by/)).not.toBeInTheDocument());
  expect(await screen.findByRole('button', { name: 'I see it too' })).toHaveFocus();
  expect(screen.queryByText('+2 points')).not.toBeInTheDocument();
  expect(screen.getByText('30 points')).toBeInTheDocument();
});

it('does not count the confirmation twice when the sightings are refreshed', async () => {
  await saveTransit();
  await saveAccount();
  fakeServer({
    'GET /me': student,
    'GET /transit': transit([vehicle({ sightings: [sighting({ confirmations: 1 })] })]),
    'POST /sightings/s1/confirm': { confirmations: 1, points: 2 },
  });
  renderPage(<VehicleList />);
  await userEvent.click(await screen.findByRole('button', { name: 'I see it too' }));
  await waitFor(async () => expect((await readSaved('transit')).vehicles[0].sightings[0].confirmations).toBe(1));
  expect(await screen.findByText('Confirmed by 1 student')).toBeInTheDocument();
});

it.each([
  ['a paid one was just now', { points: 2, confirmPoints: 2, lastPaidConfirmAt: Date.now() - 60_000 }],
  ['the daily limit is reached', { points: 100, confirmPoints: 0, lastPaidConfirmAt: null }],
])('promises no points when %s', async (_name, today) => {
  await saveTransit();
  await saveAccount({ ...student, serverTime: Date.now(), today });
  slowServer({});
  renderPage(<VehicleList />);
  await userEvent.click(await screen.findByRole('button', { name: 'I see it too' }));
  expect(await screen.findByText('Confirmed by 1 student')).toBeInTheDocument();
  expect(screen.queryByText(/points/)).not.toBeInTheDocument();
});

it('still says Confirmed after a reload', async () => {
  await saveTransit();
  await saveAccount({ ...student, confirmed: ['s1'] });
  fakeServer({});
  renderPage(<VehicleList />);
  expect(await screen.findByRole('button', { name: 'Confirmed' })).toHaveAttribute('aria-disabled', 'true');
});

it('fails at once without signal instead of waiting for it', async () => {
  onlineManager.setOnline(false);
  onTestFinished(() => onlineManager.setOnline(true));
  await saveTransit();
  await saveAccount();
  fakeServer({});
  renderPage(<VehicleList />);
  await userEvent.click(await screen.findByRole('button', { name: 'I see it too' }));
  expect(await screen.findByRole('alert')).toHaveTextContent("Can't reach CampusOrbit right now.");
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
