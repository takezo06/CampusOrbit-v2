import { screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { db, readSaved, writeSaved } from '@/lib/db';
import { fakeServer, renderPage } from '@/test/render';
import { useAccount } from '@/account/useAccount';
import { useAutoSend, useOutbox } from '@/reports/useReports';
import { useTransit } from '@/transit/useTransit';

function Probe() {
  const { status, stops, isOffline } = useTransit();
  const { account, isLoaded } = useAccount();
  const { waiting } = useOutbox();
  useAutoSend(account?.user.id);
  return <p>{`${status} stops:${stops.length} offline:${isOffline} user:${isLoaded ? account?.user.name ?? 'guest' : '?'} waiting:${waiting.length}`}</p>;
}

const transit = { serverTime: Date.now(), stops: [{ id: 1 }], vehicles: [] };

it('downloads data and saves it on the phone', async () => {
  fakeServer({ 'GET /transit': transit, 'GET /me': { user: null } });
  renderPage(<Probe />);
  await screen.findByText('ready stops:1 offline:false user:guest waiting:0');
  expect((await readSaved('transit')).stops).toHaveLength(1);
});

it('opens with saved data and stays signed in without signal', async () => {
  await writeSaved('transit', { ...transit, fetchedAt: Date.now(), clockOffset: 0 });
  await writeSaved('account', { user: { id: 'u1', name: 'Sam' } });
  fakeServer({});
  renderPage(<Probe />);
  await screen.findByText('ready stops:1 offline:true user:Sam waiting:0');
});

it('says so when nothing was ever downloaded', async () => {
  fakeServer({});
  renderPage(<Probe />);
  await screen.findByText(/^empty stops:0 offline:true user:guest/);
});

it('forgets the account when the server says the session ended', async () => {
  await writeSaved('account', { user: { id: 'u1', name: 'Sam' } });
  fakeServer({ 'GET /me': { user: null }, 'GET /transit': transit });
  renderPage(<Probe />);
  await screen.findByText(/user:guest/);
});

it('sends waiting reports when signal returns', async () => {
  await writeSaved('account', { user: { id: 'u1', name: 'Sam' } });
  await db.outbox.add({ id: 'a', userId: 'u1', vehicleId: 1, stopId: 1, note: '', seenAt: 1, state: 'pending', reason: '' });
  const routes = {};
  fakeServer(routes);
  renderPage(<Probe />);
  await screen.findByText(/waiting:1/);
  routes['POST /sightings'] = { ok: true };
  window.dispatchEvent(new Event('online'));
  await waitFor(() => expect(screen.getByText(/waiting:0/)).toBeInTheDocument());
});
