import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { addSighting, call, signedIn } from './helpers';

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

describe('GET /usual-times', () => {
  it('lists rows for active stops by stop, then hour', async () => {
    await env.DB.batch([
      env.DB.prepare('INSERT INTO usual_times (stop_id, hour, days_seen) VALUES (2, 17, 3), (1, 8, 4), (1, 6, 3), (8, 9, 5)'),
      env.DB.prepare('UPDATE stops SET is_active = 0 WHERE id = 8'),
    ]);
    const res = await call('/api/usual-times');
    expect(await res.json()).toEqual({
      usualTimes: [
        { stopId: 1, hour: 6, daysSeen: 3 },
        { stopId: 1, hour: 8, daysSeen: 4 },
        { stopId: 2, hour: 17, daysSeen: 3 },
      ],
    });
  });
});
