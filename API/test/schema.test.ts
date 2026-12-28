import { env, exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';

describe('pilot data', () => {
  it('has 8 ordered stops and only ikot vehicles switched on', async () => {
    const stops = await env.DB.prepare('SELECT name FROM stops ORDER BY sort_order').all<{ name: string }>();
    expect(stops.results.map((s) => s.name)).toEqual([
      'Sports Complex', 'CSM', 'Carim', 'Cultural Complex', 'CHSS/Admin', 'Kalimudan', 'Basak', 'Mintal',
    ]);
    const active = await env.DB.prepare('SELECT DISTINCT type FROM vehicles WHERE is_active = 1').all<{ type: string }>();
    expect(active.results).toEqual([{ type: 'ikot' }]);
  });

  it('enforces foreign keys', async () => {
    const insert = env.DB.prepare(
      "INSERT INTO sightings (id, source, user_id, vehicle_id, stop_id, seen_at, received_at) VALUES ('a', 'student', 'nobody', 1, 1, 0, 0)",
    ).run();
    await expect(insert).rejects.toThrow(/FOREIGN KEY/);
  });
});

it('serves the API', async () => {
  const res = await exports.default.fetch('http://localhost/api/health');
  expect(await res.json()).toEqual({ ok: true });
});
