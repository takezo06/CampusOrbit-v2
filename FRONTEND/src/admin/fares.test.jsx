import { onlineManager } from '@tanstack/react-query';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import { admin, fares, saveAccount } from '@/test/fixtures';
import { fakeServer, renderPage, requests } from '@/test/render';
import AdminPage from './AdminPage';

const stop = (id, name, overrides = {}) => ({ id, name, description: '', lat: null, lng: null, sortOrder: id, isActive: true, ...overrides });
const stops = [stop(1, 'Sports Complex'), stop(2, 'CSM'), stop(3, 'Mintal'), stop(4, 'Old Gate', { isActive: false })];

afterEach(() => onlineManager.setOnline(true));

/** Opens the admin Stops page. Changes to fares are remembered, as the real server does. */
async function open(routes = {}) {
  await saveAccount(admin);
  let saved = fares;
  const fetch = fakeServer({
    'GET /me': admin,
    'GET /admin/stops': { stops },
    'GET /admin/fares': () => saved,
    'PATCH /admin/fares/regular': ({ pesos }) => {
      saved = { ...saved, regular: pesos };
      return { ok: true };
    },
    'PATCH /admin/fares/special': ({ stopIds, pesos }) => {
      const others = saved.special.filter((fare) => !stopIds.every((id) => fare.stopIds.includes(id)));
      saved = { ...saved, special: pesos === null ? others : [...others, { stopIds, pesos }] };
      return { ok: true };
    },
    ...routes,
  });
  renderPage(<Routes><Route path="/admin/*" element={<AdminPage />} /></Routes>, { path: '/admin/stops' });
  return fetch;
}

const cell = (name) => screen.findByRole('button', { name });
const retype = async (box, text) => {
  await userEvent.clear(box);
  if (text) await userEvent.type(box, text);
};

it('shows the fare of every pair in both directions, for the stops that are on', async () => {
  await open();
  const table = await screen.findByRole('table', { name: 'Fares between stops' });
  expect(within(table).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['From / to', 'Sports Complex', 'CSM', 'Mintal']);
  expect(within(table).getAllByRole('rowheader').map((th) => th.textContent)).toEqual(['Sports Complex', 'CSM', 'Mintal']);
  expect(within(table).getAllByRole('cell').map((td) => td.textContent)).toEqual([
    '-', '₱10', '₱15',
    '₱10', '-', '₱10',
    '₱15', '₱10', '-',
  ]);
  expect(within(table).getByRole('button', { name: 'Mintal to Sports Complex, ₱15, own price' })).toBeInTheDocument();
  expect(within(table).getByRole('button', { name: 'CSM to Mintal, ₱10' })).toBeInTheDocument();
});

it('changes the regular fare and leaves special prices alone', async () => {
  const fetch = await open();
  await retype(await screen.findByLabelText('Regular fare in pesos'), '12');
  await userEvent.click(screen.getByRole('button', { name: 'Save regular fare' }));
  await cell('CSM to Mintal, ₱12');
  await cell('Sports Complex to Mintal, ₱15, own price');
  expect(requests(fetch, 'PATCH /admin/fares/regular')).toEqual([{ pesos: 12 }]);
  expect(await screen.findByText('Regular fare is now ₱12.')).toBeInTheDocument();
  expect(screen.getByLabelText('Regular fare in pesos')).toHaveValue('12');
});

it.each(['', '0', '1001', '12.50', '-5', 'ten', '1e2'])('sends nothing when the regular fare is "%s"', async (text) => {
  const fetch = await open();
  const box = await screen.findByLabelText('Regular fare in pesos');
  await retype(box, text);
  await userEvent.click(screen.getByRole('button', { name: 'Save regular fare' }));
  expect(box).toBeInvalid();
  expect(box).toHaveAccessibleDescription('Enter whole pesos, from 1 to 1000.');
  expect(box).toHaveFocus();
  expect(requests(fetch, 'PATCH /admin/fares/regular')).toHaveLength(0);
});

it('gives a pair its own price in both directions', async () => {
  const fetch = await open();
  await userEvent.click(await cell('Mintal to CSM, ₱10'));
  const dialog = screen.getByRole('dialog', { name: 'Mintal and CSM' });
  expect(within(dialog).queryByRole('button', { name: /Use regular fare/ })).not.toBeInTheDocument();
  await retype(within(dialog).getByLabelText('Fare in pesos'), '13{Enter}');
  await cell('CSM to Mintal, ₱13, own price');
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(await cell('Mintal to CSM, ₱13, own price')).toHaveFocus();
  expect(requests(fetch, 'PATCH /admin/fares/special')).toEqual([{ stopIds: [3, 2], pesos: 13 }]);
});

it('puts a pair back on the regular fare', async () => {
  const fetch = await open();
  await userEvent.click(await cell('Sports Complex to Mintal, ₱15, own price'));
  await userEvent.click(screen.getByRole('button', { name: 'Use regular fare (₱10)' }));
  await cell('Mintal to Sports Complex, ₱10');
  expect(requests(fetch, 'PATCH /admin/fares/special')).toEqual([{ stopIds: [1, 3], pesos: null }]);
});

it('does not give a pair its own price when nothing was changed', async () => {
  const fetch = await open();
  await userEvent.click(await cell('CSM to Mintal, ₱10'));
  await userEvent.click(screen.getByRole('button', { name: 'Save price' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(requests(fetch, 'PATCH /admin/fares/special')).toHaveLength(0);
});

it('refuses centavos for a pair', async () => {
  const fetch = await open();
  await userEvent.click(await cell('CSM to Mintal, ₱10'));
  const box = screen.getByLabelText('Fare in pesos');
  await retype(box, '12.50{Enter}');
  expect(box).toHaveAccessibleDescription('Enter whole pesos, from 1 to 1000.');
  expect(requests(fetch, 'PATCH /admin/fares/special')).toHaveLength(0);
});

it('keeps the dialog and the price when saving fails', async () => {
  await open({ 'PATCH /admin/fares/special': { status: 500, body: { error: { code: 'SERVER_ERROR', message: 'Something went wrong.' } } } });
  await userEvent.click(await cell('CSM to Mintal, ₱10'));
  await retype(screen.getByLabelText('Fare in pesos'), '13{Enter}');
  expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('Something went wrong.');
  expect(screen.getByLabelText('Fare in pesos')).toHaveValue('13');

  // Another pair starts clean.
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await userEvent.click(await cell('Sports Complex to CSM, ₱10'));
  expect(screen.getByLabelText('Fare in pesos')).toHaveValue('10');
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});

it('can load the fares again after a failure, while the stops still work', async () => {
  let works = false;
  await open({
    'GET /admin/fares': () => (works ? fares : { status: 500, body: { error: { code: 'SERVER_ERROR', message: 'Something went wrong.' } } }),
  });
  await screen.findByRole('button', { name: 'Edit CSM' });
  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong.');
  works = true;
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await screen.findByRole('table');
});

it('says why there is no matrix with fewer than two stops', async () => {
  await open({ 'GET /admin/stops': { stops: [stops[0], stops[3]] } });
  await screen.findByText('Switch on at least two stops to see the fares between them.');
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});

const failure = { status: 500, body: { error: { code: 'SERVER_ERROR', message: 'Something went wrong.' } } };

/** A route whose answer waits until answer(body) is called. */
function slow() {
  const route = {};
  route.handler = () => new Promise((resolve) => {
    route.answer = resolve;
  });
  return route;
}

it('names the pair on the page when a save fails after its dialog was closed', async () => {
  const route = slow();
  await open({ 'PATCH /admin/fares/special': route.handler });
  await userEvent.click(await cell('CSM to Mintal, ₱10'));
  await retype(screen.getByLabelText('Fare in pesos'), '13{Enter}');
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  route.answer(failure);
  expect(await screen.findByRole('alert')).toHaveTextContent('The fare between CSM and Mintal was not saved. Something went wrong.');
});

it('still tells about a failed save when another pair was open by then', async () => {
  const route = slow();
  await open({ 'PATCH /admin/fares/special': route.handler });
  await userEvent.click(await cell('CSM to Mintal, ₱10'));
  await retype(screen.getByLabelText('Fare in pesos'), '13{Enter}');
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await userEvent.click(await cell('Sports Complex to CSM, ₱10'));
  await act(async () => route.answer(failure));
  const save = screen.getByRole('button', { name: 'Save price' });
  await waitFor(() => expect(save).toHaveAttribute('aria-disabled', 'false'));
  expect(within(screen.getByRole('dialog')).queryByRole('alert')).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByRole('alert')).toHaveTextContent('The fare between CSM and Mintal was not saved.');
});

it('leaves the dialog of another pair open when an earlier save succeeds', async () => {
  const route = slow();
  await open({ 'PATCH /admin/fares/special': route.handler });
  await userEvent.click(await cell('CSM to Mintal, ₱10'));
  await retype(screen.getByLabelText('Fare in pesos'), '13{Enter}');
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await userEvent.click(await cell('Sports Complex to CSM, ₱10'));
  await act(async () => route.answer({ ok: true }));
  await screen.findByText('The fare between CSM and Mintal is now ₱13.');
  expect(screen.getByRole('dialog', { name: 'Sports Complex and CSM' })).toBeInTheDocument();
});

it('keeps what is typed while the regular fare is being saved', async () => {
  const route = slow();
  await open({ 'PATCH /admin/fares/regular': route.handler });
  const box = await screen.findByLabelText('Regular fare in pesos');
  await retype(box, '12{Enter}');
  await retype(box, '14');
  await act(async () => route.answer({ ok: true }));
  await screen.findByText('Regular fare is now ₱12.');
  expect(box).toHaveValue('14');
});

it('fails at once without signal, and never sends the price later', async () => {
  const fetch = await open({ 'PATCH /admin/fares/special': () => Promise.reject(new TypeError('offline')) });
  await userEvent.click(await cell('CSM to Mintal, ₱10'));
  act(() => onlineManager.setOnline(false));
  await retype(screen.getByLabelText('Fare in pesos'), '13{Enter}');
  expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent("Can't reach CampusOrbit right now.");
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  act(() => onlineManager.setOnline(true));
  await screen.findByRole('table');
  expect(requests(fetch, 'PATCH /admin/fares/special')).toHaveLength(1);
});
