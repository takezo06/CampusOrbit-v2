import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { addSighting, call, get, signedIn } from './helpers';

const MIN = 60_000;

type Transit = {
  serverTime: number;
  stops: { id: number; name: string }[];
  vehicles: { id: number; bodyNumber: string; sightings: { id: string; stopId: number; seenAt: number }[] }[];
};

async function transit(): Promise<Transit> {
  const res = await call('/api/transit');
  expect(res.status).toBe(200);
  return (await res.json()) as Transit;
}

describe('GET /transit', () => {
  it('lists active stops and vehicles, with an empty list for a vehicle with no sightings', async () => {
    const body = await transit();
    expect(body.stops.map((s) => s.name)[0]).toBe('Sports Complex');
    expect(body.stops).toHaveLength(8);
    expect(body.vehicles.map((v) => v.bodyNumber)).toEqual(['01', '02']);
    expect(body.vehicles[0]?.sightings).toEqual([]);
    expect(typeof body.serverTime).toBe('number');
  });

  it('returns only the 5 newest sightings, newest first', async () => {
    const me = await signedIn();
    const now = Date.now();
    for (let i = 1; i <= 7; i++) await addSighting({ userId: me.id, seenAt: now - i * MIN });
    const sightings = (await transit()).vehicles[0]?.sightings ?? [];
    expect(sightings).toHaveLength(5);
    expect(sightings[0]?.seenAt).toBe(now - MIN);
    const times = sightings.map((s) => s.seenAt);
    expect([...times].sort((a, b) => b - a)).toEqual(times);
  });

  it('keeps a late report behind a newer sighting', async () => {
    const me = await signedIn();
    const newer = await addSighting({ userId: me.id, seenAt: Date.now() - MIN, stopId: 2 });
    const late = await call('/api/sightings', {
      method: 'POST',
      cookie: me.cookie,
      body: { id: crypto.randomUUID(), vehicleId: 1, stopId: 3, note: '', seenAt: Date.now(), sentAt: Date.now() + 10 * MIN },
    });
    expect(late.status).toBe(201);
    expect((await transit()).vehicles[0]?.sightings[0]?.id).toBe(newer);
  });

  it('leaves out hidden sightings, switched-off vehicles and switched-off stops', async () => {
    const me = await signedIn();
    await addSighting({ userId: me.id, hidden: 1 });
    await addSighting({ userId: me.id, vehicleId: 2, stopId: 8 });
    await env.DB.batch([
      env.DB.prepare('UPDATE vehicles SET is_active = 0 WHERE id = 2'),
      env.DB.prepare('UPDATE stops SET is_active = 0 WHERE id = 8'),
    ]);
    const body = await transit();
    expect(body.vehicles.map((v) => v.id)).toEqual([1]);
    expect(body.vehicles[0]?.sightings).toEqual([]);
    expect(body.stops.map((s) => s.id)).not.toContain(8);
  });

  it('contains no user id, name or email', async () => {
    const me = await signedIn('private@up.edu.ph', 'Privacy Person');
    await addSighting({ userId: me.id });
    const text = await (await call('/api/transit')).text();
    expect(text).not.toContain(me.id);
    expect(text).not.toContain('Privacy Person');
    expect(text).not.toContain('private@up.edu.ph');
  });
});

type StopSighting = { id: string; plateNumber: string; bodyNumber: string; note: string; seenAt: number; confirmations: number };
type StopRow = { id: number; sightings: StopSighting[]; hasMore: boolean };
type History = { sightings: StopSighting[]; nextBefore: string | null };

const atStop = async (id: number) =>
  (await get<{ stops: StopRow[] }>('/api/transit')).stops.find((stop) => stop.id === id);

describe("each stop's sightings in GET /transit", () => {
  it('gives every detail and nothing about who reported it', async () => {
    const me = await signedIn();
    const other = await signedIn('other@up.edu.ph');
    const seenAt = Date.now() - 90 * 24 * 60 * MIN;
    const id = await addSighting({ userId: me.id, stopId: 6, vehicleId: 2, seenAt, note: 'Almost full' });
    await env.DB.prepare('INSERT INTO confirmations (sighting_id, user_id, created_at) VALUES (?, ?, ?)').bind(id, other.id, seenAt).run();
    expect(await atStop(6)).toMatchObject({
      sightings: [{ id, plateNumber: 'GAP670', bodyNumber: '02', note: 'Almost full', seenAt, confirmations: 1 }],
      hasMore: false,
    });
    expect(Object.keys((await atStop(6))!.sightings[0]!).sort()).toEqual(['bodyNumber', 'confirmations', 'id', 'note', 'plateNumber', 'seenAt']);
    expect(await atStop(1)).toMatchObject({ sightings: [], hasMore: false });
  });

  it('gives the 5 newest across vehicles and says whether there are more', async () => {
    const me = await signedIn();
    const now = Date.now();
    for (let i = 5; i >= 1; i--) await addSighting({ userId: me.id, vehicleId: 1 + (i % 2), stopId: 6, seenAt: now - i * MIN });
    expect((await atStop(6))!.hasMore).toBe(false);
    await addSighting({ userId: me.id, stopId: 6, seenAt: now - 6 * MIN });
    const stop = (await atStop(6))!;
    expect(stop.sightings.map((s) => s.seenAt)).toEqual([1, 2, 3, 4, 5].map((i) => now - i * MIN));
    expect(stop.hasMore).toBe(true);
  });

  it('keeps a switched-off vehicle but leaves out hidden sightings', async () => {
    const me = await signedIn();
    const kept = await addSighting({ userId: me.id, vehicleId: 3, stopId: 6 });
    await addSighting({ userId: me.id, stopId: 6, hidden: 1 });
    expect((await atStop(6))!.sightings).toMatchObject([{ id: kept, plateNumber: 'ABX123' }]);
  });
});

describe('GET /stops/:id/sightings', () => {
  it('pages through everything once, newest first, even when sightings share a time', async () => {
    const me = await signedIn();
    const now = Date.now();
    const added: string[] = [];
    for (let i = 0; i < 45; i++) added.push(await addSighting({ userId: me.id, stopId: 6, seenAt: now - Math.floor(i / 9) * MIN }));
    await addSighting({ userId: me.id, stopId: 5 });
    await addSighting({ userId: me.id, stopId: 6, hidden: 1 });

    const seen: StopSighting[] = [];
    const sizes: number[] = [];
    let before: string | null = null;
    do {
      const page: History = await get<History>(`/api/stops/6/sightings${before ? `?before=${before}` : ''}`);
      sizes.push(page.sightings.length);
      seen.push(...page.sightings);
      before = page.nextBefore;
    } while (before);

    expect(sizes).toEqual([20, 20, 5]);
    expect(new Set(seen.map((s) => s.id))).toEqual(new Set(added));
    const times = seen.map((s) => s.seenAt);
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it('starts with the same sightings as /transit', async () => {
    const me = await signedIn();
    const seenAt = Date.now();
    for (let i = 0; i < 7; i++) await addSighting({ userId: me.id, stopId: 6, seenAt });
    const { sightings } = await get<History>('/api/stops/6/sightings');
    expect(sightings.slice(0, 5)).toEqual((await atStop(6))!.sightings);
  });

  it('can continue from a sighting that was hidden since', async () => {
    const me = await signedIn();
    const older = await addSighting({ userId: me.id, stopId: 6, seenAt: Date.now() - MIN });
    const edge = await addSighting({ userId: me.id, stopId: 6, hidden: 1 });
    expect((await get<History>(`/api/stops/6/sightings?before=${edge}`)).sightings.map((s) => s.id)).toEqual([older]);
  });

  it('answers 404 for a stop or sighting it does not have', async () => {
    const me = await signedIn();
    const elsewhere = await addSighting({ userId: me.id, stopId: 5 });
    await env.DB.prepare('UPDATE stops SET is_active = 0 WHERE id = 8').run();
    for (const path of ['99/sightings', 'abc/sightings', '8/sightings', '6/sightings?before=nope', `6/sightings?before=${elsewhere}`]) {
      expect((await call(`/api/stops/${path}`)).status, path).toBe(404);
    }
  });

  it('contains no user id, name or email', async () => {
    const me = await signedIn('private@up.edu.ph', 'Privacy Person');
    await addSighting({ userId: me.id, stopId: 6 });
    const text = await (await call('/api/stops/6/sightings')).text();
    for (const secret of [me.id, 'Privacy Person', 'private@up.edu.ph']) expect(text).not.toContain(secret);
  });
});
