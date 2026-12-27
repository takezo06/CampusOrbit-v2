import { describe, expect, it, vi } from 'vitest';
import { db, writeSaved } from '@/lib/db';
import { savedReport } from '@/test/fixtures';
import { cooldownLeft, saveReport, sendReports, undoReport, UNDO_MS } from './outbox';

const reply = (status, body) => new Response(JSON.stringify(body), { status });
const signIn = (id = 'u1') => writeSaved('account', { user: { id } });
const queue = (id, extra = {}) => db.outbox.add(savedReport({ id, stopId: 2, seenAt: 1000, ...extra }));

describe('saving a report', () => {
  it('keeps the time it was seen and starts the cooldown', async () => {
    const id = await saveReport({ userId: 'u1', vehicleId: 1, stopId: 2, note: ' full ' });
    expect(await db.outbox.get(id)).toMatchObject({ note: 'full', state: 'pending' });
    expect(await cooldownLeft('u1')).toBeGreaterThan(299_000);
    await expect(saveReport({ userId: 'u1', vehicleId: 1, stopId: 3 })).rejects.toThrow(/wait/);
    expect(await cooldownLeft('u2')).toBe(0);
  });

  it('ignores a cooldown from the future', async () => {
    await writeSaved('lastReport:u1', Date.now() + 9_999_999);
    expect(await cooldownLeft('u1')).toBe(0);
  });
});

describe('undoing a report', () => {
  it('is not sent while it can be undone, and is gone after', async () => {
    await signIn();
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    const id = await saveReport({ userId: 'u1', vehicleId: 1, stopId: 1, holdMs: UNDO_MS });
    // It still counts as waiting, so the service worker tries again later.
    expect(await sendReports()).toEqual({ sent: 0, waiting: 1 });
    expect(await undoReport(id)).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
    expect(await db.outbox.count()).toBe(0);
    expect(await cooldownLeft('u1')).toBe(0);
  });

  it('is refused once the time is over', async () => {
    await queue('a', { holdUntil: Date.now() - 1 });
    expect(await undoReport('a')).toBe(false);
    expect(await db.outbox.count()).toBe(1);
  });

  it('does not hold a report for long when the clock was moved back', async () => {
    await signIn();
    await queue('a', { holdUntil: Date.now() + 9_999_999 });
    vi.stubGlobal('fetch', vi.fn(async () => reply(201, {})));
    expect(await sendReports()).toEqual({ sent: 1, waiting: 0 });
  });
});

describe('sending reports', () => {
  it('sends oldest first and removes what was accepted', async () => {
    await signIn();
    await queue('new', { seenAt: 2000 });
    await queue('old', { seenAt: 1000 });
    const fetch = vi.fn(async () => reply(201, {}));
    vi.stubGlobal('fetch', fetch);
    expect(await sendReports()).toEqual({ sent: 2, waiting: 0 });
    expect(fetch.mock.calls.map(([, init]) => JSON.parse(init.body).id)).toEqual(['old', 'new']);
    expect(await db.outbox.count()).toBe(0);
  });

  it.each([
    ['no signal', () => Promise.reject(new TypeError('offline'))],
    ['a server error', async () => reply(500, { error: {} })],
    ['a Wi-Fi sign-in page', async () => new Response('<html>', { status: 200 })],
    ['an expired session', async () => reply(401, { error: { code: 'SIGN_IN_REQUIRED' } })],
  ])('keeps reports after %s', async (_name, respond) => {
    await signIn();
    await queue('a');
    vi.stubGlobal('fetch', vi.fn(respond));
    expect(await sendReports()).toEqual({ sent: 0, waiting: 1 });
    expect(await db.outbox.get('a')).toMatchObject({ state: 'pending' });
  });

  it('marks a refused report with the reason and still sends the next one', async () => {
    await signIn();
    await queue('a');
    await queue('b', { seenAt: 2000 });
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(reply(409, { error: { code: 'COOLDOWN', message: 'Too soon.' } }))
      .mockResolvedValueOnce(reply(201, {})));
    expect(await sendReports()).toEqual({ sent: 1, waiting: 0 });
    expect(await db.outbox.toArray()).toMatchObject([{ id: 'a', state: 'rejected', reason: 'Too soon.' }]);
  });

  it.each([['UNKNOWN_STOP', 0], ['COOLDOWN', 299_000]])('after a %s refusal the wait is at least %i ms', async (code, atLeast) => {
    await signIn();
    await saveReport({ userId: 'u1', vehicleId: 1, stopId: 1 });
    vi.stubGlobal('fetch', vi.fn(async () => reply(422, { error: { code, message: 'No.' } })));
    await sendReports();
    const left = await cooldownLeft('u1');
    if (atLeast === 0) expect(left).toBe(0);
    else expect(left).toBeGreaterThan(atLeast);
  });

  it('says whose report it is, so the server can refuse it for anyone else', async () => {
    await signIn();
    await queue('a');
    const fetch = vi.fn(async () => reply(401, { error: { code: 'OTHER_ACCOUNT', message: 'No.' } }));
    vi.stubGlobal('fetch', fetch);
    expect(await sendReports()).toEqual({ sent: 0, waiting: 1 });
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ id: 'a', userId: 'u1' });
    expect(await db.outbox.get('a')).toMatchObject({ state: 'pending' });
  });

  it("never sends another student's reports from a shared phone", async () => {
    await signIn('u2');
    await queue('a');
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    // Nothing of theirs waits either, so the service worker does not keep retrying.
    expect(await sendReports()).toEqual({ sent: 0, waiting: 0 });
    expect(fetch).not.toHaveBeenCalled();
    expect(await db.outbox.count()).toBe(1);
  });
});
