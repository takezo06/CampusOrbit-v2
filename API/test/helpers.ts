import { env, exports } from 'cloudflare:workers';

const BASE = 'http://localhost';

/** Calls the API as a browser on the same site would. */
export function call(path: string, init: { method?: string; body?: unknown; cookie?: string; origin?: string } = {}) {
  const headers: Record<string, string> = { Origin: init.origin ?? BASE };
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  if (init.cookie) headers.Cookie = init.cookie;
  return exports.default.fetch(
    new Request(BASE + path, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    }),
  );
}

/** Creates a user and a session directly in the database, so tests do not depend on the sign-in routes. */
export async function signedIn(email = 'student@up.edu.ph', name = 'Sam Student'): Promise<{ id: string; cookie: string }> {
  const id = crypto.randomUUID();
  const token = crypto.randomUUID();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
  await env.DB.batch([
    env.DB.prepare('INSERT INTO users (id, email, name, created_at) VALUES (?, ?, ?, ?)').bind(id, email, name, Date.now()),
    env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
      .bind(hash, id, Date.now(), Date.now() + 60_000),
  ]);
  return { id, cookie: `orbit_session=${token}` };
}

/** The address in ADMIN_EMAILS (see vitest.config.ts). */
export const asAdmin = () => signedIn('admin@up.edu.ph', 'Ada Admin');

/** Inserts a sighting directly, bypassing cooldown and points rules. */
export async function addSighting(s: {
  userId: string; vehicleId?: number; stopId?: number; seenAt?: number; points?: number; hidden?: 0 | 1; note?: string;
}): Promise<string> {
  const id = crypto.randomUUID();
  const seenAt = s.seenAt ?? Date.now();
  await env.DB.prepare(
    `INSERT INTO sightings (id, source, user_id, vehicle_id, stop_id, note, seen_at, received_at, points, hidden)
     VALUES (?, 'student', ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(id, s.userId, s.vehicleId ?? 1, s.stopId ?? 1, s.note ?? '', seenAt, seenAt, s.points ?? 10, s.hidden ?? 0).run();
  return id;
}
