import { env } from 'cloudflare:workers';
import { expect, it } from 'vitest';

it('refuses a sighting by a user who does not exist', async () => {
  const insert = env.DB.prepare(
    "INSERT INTO sightings (id, source, user_id, vehicle_id, stop_id, seen_at, received_at) VALUES ('a', 'student', 'nobody', 1, 1, 0, 0)",
  ).run();
  await expect(insert).rejects.toThrow(/FOREIGN KEY/);
});
