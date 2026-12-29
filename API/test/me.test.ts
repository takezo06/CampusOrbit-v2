import { describe, expect, it } from 'vitest';
import { manilaDayStart } from '../../SHARED/rules';
import { addSighting, asAdmin, call, get, signedIn } from './helpers';
import { env } from 'cloudflare:workers';

const MIN = 60_000;
/** The leaderboard only counts reports received before today. */
const yesterday = () => manilaDayStart(Date.now()) - MIN;

type Me = {
  user: { id: string; name: string; email: string; isAdmin: boolean } | null;
  points: number;
  level: number;
  pointsToNextLevel: number;
  reportCount: number;
  recent: { id: string; plateNumber: string; stopName: string; seenAt: number; points: number; hidden: boolean }[];
};

describe('GET /me', () => {
  it('says there is no user for guests', async () => {
    expect(await (await call('/api/me')).json()).toEqual({ user: null });
  });

  it('counts only unhidden reports, and shows hidden ones in recent with no points', async () => {
    const me = await signedIn();
    for (let i = 1; i <= 3; i++) await addSighting({ userId: me.id, seenAt: Date.now() - i * MIN });
    await addSighting({ userId: me.id, seenAt: Date.now() - 4 * MIN, hidden: 1 });
    const body = await get<Me>('/api/me', me.cookie);
    expect(body.points).toBe(30);
    expect(body.reportCount).toBe(3);
    expect(body.recent).toHaveLength(4);
    expect(body.recent[3]).toMatchObject({ hidden: true, points: 0, plateNumber: 'VFK307', stopName: 'Sports Complex' });
    expect(body.user).toEqual({ id: me.id, name: 'Sam Student', email: 'student@up.edu.ph', isAdmin: false });
  });

  it('works out level and points to the next level', async () => {
    const me = await signedIn();
    for (let i = 1; i <= 10; i++) await addSighting({ userId: me.id, seenAt: Date.now() - i * MIN });
    const body = await get<Me>('/api/me', me.cookie);
    expect(body).toMatchObject({ points: 100, level: 2, pointsToNextLevel: 100 });
  });

  it('shows only the 5 newest in recent', async () => {
    const me = await signedIn();
    const now = Date.now();
    for (let i = 1; i <= 7; i++) await addSighting({ userId: me.id, seenAt: now - i * MIN });
    const body = await get<Me>('/api/me', me.cookie);
    expect(body.recent).toHaveLength(5);
    const times = body.recent.map((r) => r.seenAt);
    expect([...times].sort((a, b) => b - a)).toEqual(times);
    expect(times[0]).toBe(now - MIN);
  });

  it('marks admins', async () => {
    const admin = await asAdmin();
    const body = await get<Me>('/api/me', admin.cookie);
    expect(body.user?.isAdmin).toBe(true);
  });
});

describe('GET /leaderboard', () => {
  it('refuses guests', async () => {
    expect((await call('/api/leaderboard')).status).toBe(401);
  });

  it('gives everyone their own place even on ties, shortens names, and shows points only to you', async () => {
    const ana = await signedIn('ana@up.edu.ph', 'Ana Reyes Cruz');
    const ben = await signedIn('ben@up.edu.ph', 'Ben Santos');
    const cara = await signedIn('cara@up.edu.ph', 'Cara Dela Cruz');
    const dan = await signedIn('dan@up.edu.ph', 'Dan Ong');
    const ghost = await signedIn('ghost@up.edu.ph', 'Ghost Hidden');
    await addSighting({ userId: ana.id, points: 150, seenAt: yesterday() });
    await addSighting({ userId: ben.id, points: 30, seenAt: yesterday() });
    await addSighting({ userId: cara.id, points: 30, seenAt: yesterday() });
    await addSighting({ userId: dan.id, points: 30, seenAt: yesterday() });
    await addSighting({ userId: ghost.id, points: 10, hidden: 1, seenAt: yesterday() });

    const res = await call('/api/leaderboard', { cookie: dan.cookie });
    expect(await res.json()).toEqual({
      leaders: [
        { rank: 1, name: 'Ana C.', level: 2, isYou: false },
        { rank: 2, name: 'Ben S.', level: 1, isYou: false },
        { rank: 3, name: 'Cara C.', level: 1, isYou: false },
        { rank: 4, name: 'Dan O.', level: 1, isYou: true, points: 30 },
      ],
    });
  });

  it('does not change when someone reports, so it cannot show who just did', async () => {
    const ana = await signedIn('ana@up.edu.ph', 'Ana Reyes');
    const ben = await signedIn('ben@up.edu.ph', 'Ben Santos');
    await addSighting({ userId: ben.id, points: 20, seenAt: yesterday() });
    const before = await get('/api/leaderboard', ana.cookie);

    const now = Date.now();
    // One report from now, and one that was seen yesterday but only arrives now.
    for (const age of [0, 20 * 60 * MIN]) {
      const body = { id: crypto.randomUUID(), vehicleId: 1, stopId: 1, note: '', seenAt: now - age, sentAt: now };
      expect((await call('/api/sightings', { method: 'POST', cookie: ben.cookie, body })).status).toBe(201);
    }
    expect(await get('/api/leaderboard', ana.cookie)).toEqual(before);
    // Ben still sees his own points at once.
    expect(await get<Me>('/api/me', ben.cookie)).toMatchObject({ points: 40 });
  });

  it('leaves out suspended students and never returns emails or ids', async () => {
    const ana = await signedIn('ana@up.edu.ph', 'Ana Reyes');
    const ben = await signedIn('ben@up.edu.ph', 'Ben Santos');
    await addSighting({ userId: ana.id, points: 10, seenAt: yesterday() });
    await addSighting({ userId: ben.id, points: 20, seenAt: yesterday() });
    await env.DB.prepare('UPDATE users SET suspended = 1 WHERE id = ?').bind(ben.id).run();
    const text = await (await call('/api/leaderboard', { cookie: ana.cookie })).text();
    expect(text).not.toContain('Ben');
    expect(text).not.toContain(ana.id);
    expect(text).not.toContain('@');
  });
});
