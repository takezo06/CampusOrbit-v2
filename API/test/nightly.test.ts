import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { runNightly } from '../src/nightly';
import { signedIn } from './helpers';

const DAY = 86_400_000;
/** 02:00 in Manila on 23 Dec 2026. */
const NOW = Date.UTC(2026, 11, 22, 18, 0);

describe('runNightly', () => {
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
