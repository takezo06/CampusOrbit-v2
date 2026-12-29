import { expect, it, vi } from 'vitest';
import { REQUEST_TIMEOUT_MS } from '@shared/rules';
import { db, readSaved, writeSaved } from '@/lib/db';
import { saveAccount, savedReport, saveTransit, student } from '@/test/fixtures';
import { fakeServer } from '@/test/render';
import { saveReport, sendReports } from '@/reports/outbox';
import { confirmSighting, dropCountedAwards, readRewards, saveAward } from './awards';
import { totals } from './totals';

const shownPoints = async () => {
  const { account, ...rest } = await readRewards();
  return totals(account, { ...rest, now: Date.now() }).points;
};
const award = (extra) => ({ id: 'a', kind: 'report', points: 10, savedAt: 1000, ...extra });

it('holds the total when a report is sent without a refresh, as the service worker does', async () => {
  await saveAccount();
  await db.outbox.add(savedReport());
  fakeServer({ 'POST /sightings': { status: 201, body: { id: 'w', seenAt: Date.now(), points: 10 } } });
  expect(await shownPoints()).toBe(40);
  await sendReports();
  expect(await db.outbox.count()).toBe(0);
  expect(await shownPoints()).toBe(40);
});

it('moves to what the server paid, and steps back when it refuses', async () => {
  await saveAccount();
  await db.outbox.bulkAdd([savedReport(), savedReport({ id: 'x', seenAt: Date.now() + 1 })]);
  fakeServer({
    'POST /sightings': ({ id }) => (id === 'w'
      ? { status: 201, body: { id, points: 4 } }
      : { status: 422, body: { error: { code: 'UNKNOWN_STOP', message: 'No.' } } }),
  });
  expect(await shownPoints()).toBe(50);
  await sendReports();
  expect(await shownPoints()).toBe(34);
});

it("keeps each student's awards apart on a shared phone", async () => {
  await saveAward('u1', award());
  await db.outbox.add(savedReport());
  await saveAccount({ ...student, user: { ...student.user, id: 'u2' } });
  expect(await shownPoints()).toBe(30);
});

it('remembers what a report was promised when it was made', async () => {
  await saveAccount({ ...student, serverTime: Date.now(), today: { points: 94, confirmPoints: 0, lastPaidConfirmAt: null } });
  await saveReport({ userId: 'u1', vehicleId: 1, stopId: 1 });
  expect(await db.outbox.toArray()).toMatchObject([{ points: 6 }]);
});

it('drops only the awards from before the refresh started', async () => {
  await saveAward('u1', award({ id: 'before', savedAt: Date.now() - 1000 }));
  await saveAward('u1', award({ id: 'after', savedAt: Date.now() }));
  // The phone's clock was moved back since. Kept, it would count for ever.
  await saveAward('u1', award({ id: 'future', savedAt: Date.now() + 9_999_999 }));
  await dropCountedAwards('u1', Date.now() - 500);
  expect((await readSaved('awards:u1')).map(({ id }) => id)).toEqual(['after']);
});

it('counts a confirmation at once, then holds what the server paid', async () => {
  await saveAccount();
  await saveTransit();
  let answer;
  fakeServer({ 'POST /sightings/s1/confirm': () => new Promise((resolve) => { answer = resolve; }) });
  const sending = confirmSighting({ userId: 'u1', sightingId: 's1', points: 2 });
  await vi.waitFor(() => expect(answer).toBeDefined());
  expect(await shownPoints()).toBe(32);
  expect((await readRewards()).awards).toMatchObject([{ id: 's1', confirmations: 1 }]);

  // A refresh that started before the answer does not know about it, so it must stay.
  await dropCountedAwards('u1', Date.now() + 1);
  expect(await shownPoints()).toBe(32);

  answer({ confirmations: 4, points: 1 });
  await sending;
  expect(await shownPoints()).toBe(31);
  expect((await readRewards()).awards).toMatchObject([{ id: 's1', confirmations: 4 }]);
});

it('takes a failed confirmation back', async () => {
  await saveAccount();
  fakeServer({});
  await expect(confirmSighting({ userId: 'u1', sightingId: 's1', points: 2 })).rejects.toThrow(/reach/);
  expect(await shownPoints()).toBe(30);
});

it('forgets a confirmation whose request ended with the app', async () => {
  await saveAccount();
  await writeSaved('awards:u1', [{ id: 's1', kind: 'confirm', points: 2, isPending: true, savedAt: Date.now() - 2 * REQUEST_TIMEOUT_MS }]);
  expect(await shownPoints()).toBe(30);
});
