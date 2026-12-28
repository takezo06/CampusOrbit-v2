import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { runNightly } from '../src/nightly';
import { addSighting, signedIn } from './helpers';

const DAY = 86_400_000;
/** 02:00 in Manila on 23 Dec 2026. */
const NOW = Date.UTC(2026, 11, 22, 18, 0);
/** A Manila wall-clock time on a given date, e.g. manila(10, 9, 15). */
const manila = (day: number, hour: number, minute = 0) => Date.UTC(2026, 11, day, hour - 8, minute);

async function usual(): Promise<{ stop_id: number; hour: number; days_seen: number }[]> {
  const rows = await env.DB.prepare('SELECT stop_id, hour, days_seen FROM usual_times ORDER BY stop_id, hour')
    .all<{ stop_id: number; hour: number; days_seen: number }>();
  return rows.results;
}

describe('runNightly', () => {
  it('needs sightings on 3 different days, counted by Manila date, at Manila hours', async () => {
    const me = await signedIn();
    for (const day of [10, 11, 12]) await addSighting({ userId: me.id, stopId: 1, seenAt: manila(day, 9, 15) });
    for (const day of [10, 11]) await addSighting({ userId: me.id, stopId: 2, seenAt: manila(day, 9, 15) });
    for (const day of [10, 11, 12]) await addSighting({ userId: me.id, stopId: 4, seenAt: manila(day, 23, 30) });
    for (const m of [0, 5, 10]) await addSighting({ userId: me.id, stopId: 5, seenAt: manila(10, 9, m) });
    await addSighting({ userId: me.id, stopId: 3, seenAt: manila(10, 9, 15) });
    await addSighting({ userId: me.id, stopId: 3, seenAt: manila(11, 9, 15) });
    await addSighting({ userId: me.id, stopId: 3, seenAt: manila(12, 9, 15), hidden: 1 });

    await runNightly(env, NOW);

    expect(await usual()).toEqual([
      { stop_id: 1, hour: 9, days_seen: 3 },
      { stop_id: 4, hour: 23, days_seen: 3 },
    ]);
  });

  it('ignores sightings older than 28 days', async () => {
    const me = await signedIn();
    // 1 to 3 November is more than 28 days before NOW, so these fall outside the window.
    for (const day of [1, 2, 3]) await addSighting({ userId: me.id, stopId: 6, seenAt: Date.UTC(2026, 10, day, 1) });
    await runNightly(env, NOW);
    expect(await usual()).toEqual([]);
  });

  it('removes stale usual times and rebuilds them', async () => {
    await env.DB.prepare('INSERT INTO usual_times (stop_id, hour, days_seen) VALUES (7, 3, 5)').run();
    await runNightly(env, NOW);
    expect(await usual()).toEqual([]);
  });

  it('removes only sessions that have expired', async () => {
    const me = await signedIn();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
        .bind('expired-hash', me.id, NOW - 2 * DAY, NOW),
      env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
        .bind('live-hash', me.id, NOW - DAY, NOW + 1),
    ]);
    await runNightly(env, NOW);
    const left = await env.DB.prepare('SELECT token_hash FROM sessions WHERE token_hash IN (?, ?)')
      .bind('expired-hash', 'live-hash').all<{ token_hash: string }>();
    expect(left.results.map((r) => r.token_hash)).toEqual(['live-hash']);
  });
});
