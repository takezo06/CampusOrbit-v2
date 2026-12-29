import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { readSaved } from '@/lib/db';
import { saveAccount, student } from '@/test/fixtures';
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
