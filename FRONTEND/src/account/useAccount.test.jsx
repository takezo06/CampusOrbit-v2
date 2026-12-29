import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { db, readSaved } from '@/lib/db';
import { queryKeys } from '@/lib/queryKeys';
import { sendReports } from '@/reports/outbox';
import { saveAward } from '@/rewards/awards';
import { useRewards } from '@/rewards/useRewards';
import { oldStudent, saveAccount, savedReport, student } from '@/test/fixtures';
import { fakeServer, renderPage, requests } from '@/test/render';
import { ACCOUNT_KEY } from './savedAccount';
import { useAccount } from './useAccount';

function Probe() {
  const { isLoaded, account, signIn, signOut } = useAccount();
  return (
    <>
      <p>{isLoaded ? account?.user.name ?? 'guest' : 'loading'}</p>
      <button type="button" onClick={signOut}>Sign out</button>
      <button type="button" onClick={() => signIn('/auth/dev', { email: 'sam@up.edu.ph' })}>Sign in</button>
    </>
  );
}

/** A GET /me whose answers wait until they are released. */
function slowAccount() {
  const waiting = [];
  return { route: () => new Promise((resolve) => { waiting.push(resolve); }), answer: (index, body) => waiting[index](body) };
}
const settle = () => act(() => new Promise((resolve) => { setTimeout(resolve, 50); }));

it('does not bring the account back when an answer arrives after sign-out', async () => {
  await saveAccount();
  const me = slowAccount();
  const fetch = fakeServer({ 'GET /me': me.route, 'POST /auth/sign-out': { ok: true } });
  renderPage(<Probe />);
  await screen.findByText('Sam Reyes Cruz');
  await waitFor(() => expect(requests(fetch, 'GET /me')).toHaveLength(1));

  await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  await screen.findByText('guest');
  me.answer(0, student);
  await settle();
  expect(await readSaved(ACCOUNT_KEY)).toBeUndefined();
  expect(screen.getByText('guest')).toBeInTheDocument();
});

it('asks again after sign-in instead of trusting an answer from before it', async () => {
  const me = slowAccount();
  const fetch = fakeServer({ 'GET /me': me.route, 'POST /auth/dev': { ok: true } });
  renderPage(<Probe />);
  await waitFor(() => expect(requests(fetch, 'GET /me')).toHaveLength(1));

  await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  await waitFor(() => expect(requests(fetch, 'GET /me')).toHaveLength(2));
  me.answer(1, student);
  await screen.findByText('Sam Reyes Cruz');
  me.answer(0, { user: null });
  await settle();
  expect(await readSaved(ACCOUNT_KEY)).toMatchObject({ user: { id: 'u1' } });
});

it('keeps an award that arrives while an older answer is on its way, and drops it with the next one', async () => {
  await saveAccount();
  const me = slowAccount();
  const fetch = fakeServer({ 'GET /me': me.route });
  const { client } = renderPage(<Probe />);
  await waitFor(() => expect(requests(fetch, 'GET /me')).toHaveLength(1));
  await settle(); // So that the award is clearly later than the request
  await saveAward('u1', { id: 'w', kind: 'report', points: 10, savedAt: Date.now() });

  me.answer(0, student);
  await settle();
  expect(await readSaved('awards:u1')).toHaveLength(1);

  act(() => { client.invalidateQueries({ queryKey: queryKeys.account }); });
  await waitFor(() => expect(requests(fetch, 'GET /me')).toHaveLength(2));
  me.answer(1, { ...student, points: 40 });
  await waitFor(async () => expect(await readSaved('awards:u1')).toEqual([]));
  expect(await readSaved(ACCOUNT_KEY)).toMatchObject({ points: 40 });
});

it("remembers how far the phone's clock is from the server's", async () => {
  fakeServer({ 'GET /me': { ...student, serverTime: Date.now() + 3_600_000 } });
  renderPage(<Probe />);
  await screen.findByText('Sam Reyes Cruz');
  const { clockOffset } = await readSaved(ACCOUNT_KEY);
  expect(Math.abs(clockOffset - 3_600_000)).toBeLessThan(5000);
});

it('keeps the newer account when another tab has an older answer that arrives last', async () => {
  await saveAccount();
  await db.outbox.add(savedReport());
  const me = slowAccount();
  const fetch = fakeServer({ 'GET /me': me.route, 'POST /sightings': { status: 201, body: { id: 'w', points: 10 } } });
  const asked = (count) => waitFor(() => expect(requests(fetch, 'GET /me')).toHaveLength(count));
  const Points = () => <p>{useRewards()?.points} points</p>;

  const { client } = renderPage(<><Probe /><Points /></>);
  await asked(1);
  await settle(); // So that the report is clearly later than the first request
  await sendReports();
  renderPage(<><Probe /><Points /></>);
  await asked(2);
  const older = { ...student, serverTime: Date.now() - 40 };
  const newer = { ...student, serverTime: Date.now(), points: 40, recent: [{ id: 'w', points: 10, confirmations: 0, bonus: 0, hidden: false }] };
  me.answer(1, newer);
  await waitFor(async () => expect(await readSaved(ACCOUNT_KEY)).toMatchObject({ points: 40 }));
  me.answer(0, older);
  await settle();

  expect(await readSaved(ACCOUNT_KEY)).toMatchObject({ points: 40 });
  expect(screen.getAllByText('40 points')).toHaveLength(2);
  expect(client.getQueryData(queryKeys.account)).toMatchObject({ points: 40 });
});

it('replaces an account from another student or from before server times, whatever its time', async () => {
  const later = Date.now() + 60_000;
  await saveAccount({ ...student, user: { ...student.user, id: 'u2' }, serverTime: later });
  fakeServer({ 'GET /me': { ...student, points: 50 } });
  const { client } = renderPage(<Probe />);
  await waitFor(async () => expect(await readSaved(ACCOUNT_KEY)).toMatchObject({ user: { id: 'u1' }, points: 50 }));
  await saveAccount(oldStudent);
  act(() => { client.invalidateQueries({ queryKey: queryKeys.account }); });
  await waitFor(async () => expect(await readSaved(ACCOUNT_KEY)).toMatchObject({ points: 50 }));
});
