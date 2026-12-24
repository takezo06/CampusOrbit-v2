import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { runNightly } from '../src/nightly';
import { addSighting, get, signedIn } from './helpers';

const DAY = 86_400_000;
/** 02:00 in Manila on 23 Dec 2026. */
const NOW = Date.UTC(2026, 11, 22, 18, 0);
/** A Manila wall-clock time on a given date, e.g. manila(10, 9, 15). */
const manila = (day: number, hour: number, minute = 0) => Date.UTC(2026, 11, day, hour - 8, minute);

type UsualTime = { stopId: number; hour: number; daysSeen: number };
const usual = async () => (await get<{ usualTimes: UsualTime[] }>('/api/usual-times')).usualTimes;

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
      { stopId: 1, hour: 9, daysSeen: 3 },
      { stopId: 4, hour: 23, daysSeen: 3 },
    ]);
  });

  it('counts the last 28 days and nothing older', async () => {
    const me = await signedIn();
    // 28 days before NOW is 02:00 in Manila on 25 November. These are all at 9 AM in Manila.
    const november = (day: number) => Date.UTC(2026, 10, day, 1);
    for (const day of [22, 23, 24]) await addSighting({ userId: me.id, stopId: 6, seenAt: november(day) });
    for (const day of [25, 26, 27]) await addSighting({ userId: me.id, stopId: 7, seenAt: november(day) });
    await runNightly(env, NOW);
    expect(await usual()).toEqual([{ stopId: 7, hour: 9, daysSeen: 3 }]);
  });

  it('removes usual times that stopped happening', async () => {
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
