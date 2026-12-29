import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { manilaDayStart } from '../../SHARED/rules';
import { addSighting, call, signedIn } from './helpers';

const MIN = 60_000;

type Body = { id: string; userId?: string; vehicleId: number; stopId: number; note: string; seenAt: number; sentAt: number };

/** A report the phone sent `ageMs` after it was seen. Negative ages are sent as-is. */
function report(ageMs = 0, overrides: Partial<Body> = {}): Body {
  const now = Date.now();
  return { id: crypto.randomUUID(), vehicleId: 1, stopId: 1, note: '', seenAt: now, sentAt: now + ageMs, ...overrides };
}

function post(cookie: string | undefined, body: unknown) {
  return call('/api/sightings', { method: 'POST', body, cookie });
}

/**
 * A time on the same Manila day as `now` that is at least 10 minutes from `now`,
 * so seeding it never trips the cooldown and the test works at any hour.
 */
function sameDayAwayFromNow(now: number, i: number): number {
  const start = manilaDayStart(now);
  return now - start >= 60 * MIN ? start + i * MIN : now + 10 * MIN + i * MIN;
}

describe('POST /sightings', () => {
  it('refuses guests', async () => {
    const res = await post(undefined, report());
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: { code: 'SIGN_IN_REQUIRED' } });
  });

  it('saves a report and gives 10 points', async () => {
    const me = await signedIn();
    const b = report();
    const res = await post(me.cookie, { ...b, note: '  Full  ' });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: b.id, seenAt: expect.any(Number), points: 10 });
    const row = await env.DB.prepare('SELECT user_id, source, note, points FROM sightings WHERE id = ?')
      .bind(b.id).first<{ user_id: string; source: string; note: string; points: number }>();
    expect(row).toEqual({ user_id: me.id, source: 'student', note: 'Full', points: 10 });
  });

  it('answers a repeat of the same id with the original result', async () => {
    const me = await signedIn();
    const b = report();
    const first = await (await post(me.cookie, b)).json();
    const again = await post(me.cookie, b);
    expect(again.status).toBe(200);
    expect(await again.json()).toEqual(first);
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM sightings').first('n')).toBe(1);
  });

  it('refuses an id that belongs to another student', async () => {
    const owner = await signedIn('owner@up.edu.ph');
    const other = await signedIn('other@up.edu.ph');
    const b = report();
    expect((await post(owner.cookie, b)).status).toBe(201);
    const res = await post(other.cookie, b);
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: { code: 'ID_TAKEN' } });
  });

  it('lets exactly one of ten simultaneous reports through', async () => {
    const me = await signedIn();
    const responses = await Promise.all(Array.from({ length: 10 }, () => post(me.cookie, report())));
    const statuses = responses.map((r) => r.status).sort();
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(9);
    const codes = await Promise.all(responses.filter((r) => r.status === 409).map(async (r) => (await r.json() as { error: { code: string } }).error.code));
    expect(new Set(codes)).toEqual(new Set(['COOLDOWN']));
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM sightings').first('n')).toBe(1);
  });

  it('stores roughly the right time when the phone clock is a year wrong', async () => {
    const me = await signedIn();
    const yearAgo = Date.now() - 365 * 24 * 60 * MIN;
    const before = Date.now();
    const res = await post(me.cookie, { id: crypto.randomUUID(), vehicleId: 1, stopId: 1, note: '', seenAt: yearAgo - 5_000, sentAt: yearAgo });
    const body = (await res.json()) as { seenAt: number };
    expect(res.status).toBe(201);
    expect(body.seenAt).toBeGreaterThanOrEqual(before - 5_000);
    expect(body.seenAt).toBeLessThanOrEqual(Date.now());
  });

  it('accepts reports 280 s apart and refuses 260 s apart, even when the older one arrives second', async () => {
    const apart280 = await signedIn('gap280@up.edu.ph');
    expect((await post(apart280.cookie, report(0))).status).toBe(201);
    expect((await post(apart280.cookie, report(280_000))).status).toBe(201);

    const apart260 = await signedIn('gap260@up.edu.ph');
    expect((await post(apart260.cookie, report(0))).status).toBe(201);
    const res = await post(apart260.cookie, report(260_000));
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: { code: 'COOLDOWN' } });
  });

  it('accepts a report exactly 24 hours old and refuses one a millisecond older', async () => {
    const me = await signedIn();
    expect((await post(me.cookie, report(86_400_000))).status).toBe(201);
    const late = await signedIn('late@up.edu.ph');
    const res = await post(late.cookie, report(86_400_001));
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ error: { code: 'TOO_OLD', message: 'This report is more than 24 hours old.' } });
  });

  it('refuses a report sent before it was seen', async () => {
    const me = await signedIn();
    const res = await post(me.cookie, report(-1));
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ error: { code: 'IN_FUTURE' } });
  });

  it('gives the 9th report of a Manila day 10 points', async () => {
    const me = await signedIn();
    const now = Date.now();
    for (let i = 1; i <= 8; i++) await addSighting({ userId: me.id, seenAt: sameDayAwayFromNow(now, i), points: 10 });
    const res = await post(me.cookie, report());
    expect(await res.json()).toMatchObject({ points: 10 });
  });

  it('gives 0 points to the 11th report in a Manila day', async () => {
    const me = await signedIn();
    const now = Date.now();
    for (let i = 1; i <= 10; i++) await addSighting({ userId: me.id, seenAt: sameDayAwayFromNow(now, i), points: 10 });
    const res = await post(me.cookie, report());
    expect(res.status).toBe(201);
    expect(await res.json()).toMatchObject({ points: 0 });
  });

  it('starts the day at Manila midnight, so yesterday evening in Manila does not count', async () => {
    const me = await signedIn();
    const start = manilaDayStart(Date.now());
    for (let i = 1; i <= 10; i++) await addSighting({ userId: me.id, seenAt: start - 5 * MIN - i * MIN, points: 10 });
    const res = await post(me.cookie, report());
    expect(await res.json()).toMatchObject({ points: 10 });
  });

  it("refuses a report saved by another student on the same phone, and stores nothing", async () => {
    const ana = await signedIn('ana@up.edu.ph');
    const ben = await signedIn('ben@up.edu.ph');
    const res = await post(ben.cookie, report(0, { userId: ana.id }));
    // The website keeps a report waiting after a 401.
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: { code: 'OTHER_ACCOUNT' } });
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM sightings').first('n')).toBe(0);
    expect((await post(ana.cookie, report(0, { userId: ana.id }))).status).toBe(201);
  });

  it('accepts 10 late reports a day, even at once, but no more', async () => {
    const me = await signedIn();
    const late = (i: number) => report(i * 6 * MIN);
    const responses = await Promise.all(Array.from({ length: 14 }, (_, i) => post(me.cookie, late(i + 1))));
    expect(responses.filter((r) => r.status === 201)).toHaveLength(10);
    const refused = responses.filter((r) => r.status !== 201);
    expect(new Set(refused.map((r) => r.status))).toEqual(new Set([422]));
    expect(await refused[0]!.json()).toMatchObject({ error: { code: 'TOO_MANY_LATE' } });
    // Reports sent right away are not affected.
    expect((await post(me.cookie, report())).status).toBe(201);
  });

  it('counts only late reports from the last 24 hours, and not those sent on time', async () => {
    const me = await signedIn();
    const now = Date.now();
    // Sent on time, today.
    for (let i = 1; i <= 12; i++) await addSighting({ userId: me.id, seenAt: now - (60 + i * 6) * MIN });
    // Late, but received two days ago.
    for (let i = 1; i <= 12; i++) await addSighting({ userId: me.id, seenAt: now - 50 * 60 * MIN - i * 6 * MIN });
    await env.DB.prepare('UPDATE sightings SET received_at = ?1 WHERE seen_at < ?1').bind(now - 48 * 60 * MIN).run();
    expect((await post(me.cookie, report(20 * MIN))).status).toBe(201);
  });

  it('refuses a note over 200 characters and accepts 200', async () => {
    const me = await signedIn();
    expect((await post(me.cookie, report(0, { note: 'a'.repeat(201) } as Partial<Body>))).status).toBe(422);
    const ok = await post(me.cookie, { ...report(), note: 'a'.repeat(200) });
    expect(ok.status).toBe(201);
  });

  it('refuses an inactive vehicle, a missing vehicle, and an inactive stop', async () => {
    const me = await signedIn();
    const inactive = await post(me.cookie, report(0, { vehicleId: 3 }));
    expect(await inactive.json()).toMatchObject({ error: { code: 'UNKNOWN_VEHICLE' } });
    const missing = await post(me.cookie, report(0, { vehicleId: 999 }));
    expect(missing.status).toBe(422);
    await env.DB.prepare('UPDATE stops SET is_active = 0 WHERE id = 2').run();
    const stop = await post(me.cookie, report(0, { stopId: 2 }));
    expect(stop.status).toBe(422);
    expect(await stop.json()).toMatchObject({ error: { code: 'UNKNOWN_STOP' } });
  });
});

describe('manilaDayStart', () => {
  it('is Manila midnight, not UTC midnight', () => {
    // 23:59:59.999 in Manila on 21 Dec is still 20 Dec's Manila day.
    expect(manilaDayStart(Date.UTC(2026, 11, 21, 15, 59, 59, 999))).toBe(Date.UTC(2026, 11, 20, 16));
    // 00:00 in Manila on 22 Dec starts a new day.
    expect(manilaDayStart(Date.UTC(2026, 11, 21, 16))).toBe(Date.UTC(2026, 11, 21, 16));
    expect(manilaDayStart(Date.UTC(2026, 11, 22, 15, 59, 59, 999))).toBe(Date.UTC(2026, 11, 21, 16));
  });
});

describe('POST /sightings/:id/confirm', () => {
  it('counts each student once and repeats are harmless', async () => {
    const author = await signedIn('author@up.edu.ph');
    const a = await signedIn('a@up.edu.ph');
    const b = await signedIn('b@up.edu.ph');
    const sid = await addSighting({ userId: author.id, seenAt: Date.now() - MIN });
    const path = `/api/sightings/${sid}/confirm`;
    expect(await (await call(path, { method: 'POST', cookie: a.cookie })).json()).toEqual({ confirmations: 1, points: 2 });
    expect(await (await call(path, { method: 'POST', cookie: a.cookie })).json()).toEqual({ confirmations: 1, points: 2 });
    expect(await (await call(path, { method: 'POST', cookie: b.cookie })).json()).toEqual({ confirmations: 2, points: 2 });
  });

  it('refuses the author, guests, old sightings, hidden and unknown ids', async () => {
    const author = await signedIn('author@up.edu.ph');
    const other = await signedIn('other@up.edu.ph');
    const own = await addSighting({ userId: author.id, seenAt: Date.now() - MIN });
    const old = await addSighting({ userId: author.id, seenAt: Date.now() - 31 * MIN });
    const hidden = await addSighting({ userId: author.id, seenAt: Date.now() - MIN, hidden: 1 });

    const self = await call(`/api/sightings/${own}/confirm`, { method: 'POST', cookie: author.cookie });
    expect(self.status).toBe(409);
    expect(await self.json()).toMatchObject({ error: { code: 'OWN_SIGHTING' } });

    const guest = await call(`/api/sightings/${own}/confirm`, { method: 'POST' });
    expect(guest.status).toBe(401);

    const stale = await call(`/api/sightings/${old}/confirm`, { method: 'POST', cookie: other.cookie });
    expect(stale.status).toBe(422);
    expect(await stale.json()).toMatchObject({ error: { code: 'TOO_OLD' } });

    const hid = await call(`/api/sightings/${hidden}/confirm`, { method: 'POST', cookie: other.cookie });
    expect(hid.status).toBe(404);

    const unknown = await call('/api/sightings/nope/confirm', { method: 'POST', cookie: other.cookie });
    expect(unknown.status).toBe(404);
  });
});
