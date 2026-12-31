import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { readSaved, writeSaved } from '@/lib/db';
import { fares, stops } from '@/test/fixtures';
import { fakeServer, renderPage } from '@/test/render';
import StopsPage from '@/transit/StopsPage';

const [gate, library] = stops;
const mintal = { ...gate, id: 3, name: 'Mintal' };
const route = [gate, library, mintal]; // fares gives Gate 1 to Mintal its own price

const save = (saved = {}) =>
  writeSaved('transit', { stops: route, vehicles: [], fares, fetchedAt: Date.now(), clockOffset: 0, ...saved });

/** Opens the Stops page with what is saved on the phone, and no signal. */
async function open(saved) {
  await save(saved);
  fakeServer({});
  renderPage(<StopsPage />, { path: '/stops' });
  await screen.findByRole('heading', { level: 2, name: 'Gate 1' });
}

const choose = async (from, to) => {
  await userEvent.selectOptions(screen.getByLabelText('From'), from);
  await userEvent.selectOptions(screen.getByLabelText('To'), to);
};
const answer = () => screen.getAllByRole('status').find((status) => status.closest('section'));

it('lists the stops in route order and starts with nothing chosen', async () => {
  await open();
  const names = [...screen.getByLabelText('From').options].map((option) => option.textContent);
  expect(names).toEqual(['Choose a stop', 'Gate 1', 'Library', 'Mintal']);
  expect(answer()).toHaveTextContent(/^Choose two stops to see the fare\.$/);
});

it.each([
  ['Gate 1', 'Mintal', '₱15'],
  ['Mintal', 'Gate 1', '₱15'],
  ['Gate 1', 'Library', '₱10'],
  ['Mintal', 'Library', '₱10'],
])('from %s to %s is %s, without signal', async (from, to, price) => {
  await open();
  await choose(from, to);
  expect(answer()).toHaveTextContent(`${price}${from} to ${to}`);
});

it('asks for two different stops', async () => {
  await open();
  await choose('Library', 'Library');
  expect(answer()).toHaveTextContent('Choose two different stops.');
  expect(answer()).not.toHaveTextContent('₱');
});

it('never guesses a price on a phone that has not refreshed since the update', async () => {
  await open({ fares: undefined });
  expect(screen.getByText('Connect to the internet once to download the fares.')).toBeInTheDocument();
  expect(screen.queryByLabelText('From')).not.toBeInTheDocument();
  expect(document.body).not.toHaveTextContent('₱');
});

it('is left out with fewer than two stops', async () => {
  await open({ stops: [gate] });
  expect(screen.queryByRole('heading', { name: 'Fares' })).not.toBeInTheDocument();
});

it('forgets a chosen stop that is switched off, and shows a new price', async () => {
  await open();
  await choose('Gate 1', 'Library');
  await act(() => save({ fares: { ...fares, regular: 12 } }));
  await waitFor(() => expect(answer()).toHaveTextContent('₱12'));
  await act(() => save({ stops: [gate, mintal] }));
  await waitFor(() => expect(answer()).toHaveTextContent('Choose two stops to see the fare.'));
  expect(screen.getByLabelText('To')).toHaveValue('');
});

it('downloads the fares with the stops', async () => {
  fakeServer({ 'GET /transit': { serverTime: Date.now(), stops: route, vehicles: [], fares } });
  renderPage(<StopsPage />, { path: '/stops' });
  await screen.findByLabelText('From');
  expect((await readSaved('transit')).fares).toEqual(fares);
});
