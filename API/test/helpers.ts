import { env, exports } from 'cloudflare:workers';
import { SESSION_COOKIE, createSession } from '../src/session';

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

/** Creates a user and a session without the sign-in routes, so other tests do not depend on them. */
export async function signedIn(email = 'student@up.edu.ph', name = 'Sam Student'): Promise<{ id: string; cookie: string }> {
  const id = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO users (id, email, name, created_at) VALUES (?, ?, ?, ?)').bind(id, email, name, Date.now()).run();
  return { id, cookie: `${SESSION_COOKIE}=${await createSession(env.DB, id)}` };
}

/** The address in ADMIN_EMAILS (see vitest.config.ts). */
export const asAdmin = () => signedIn('admin@up.edu.ph', 'Ada Admin');

/** The JSON body of a GET. */
export async function get<T>(path: string, cookie?: string): Promise<T> {
  return (await call(path, { cookie })).json();
}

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

/** Inserts a confirmation directly, bypassing its checks and points rules. */
export async function addConfirmation(c: {
  sightingId: string; userId: string; createdAt?: number; points?: number; authorPoints?: number;
}): Promise<void> {
  await env.DB.prepare('INSERT INTO confirmations (sighting_id, user_id, created_at, points, author_points) VALUES (?, ?, ?, ?, ?)')
    .bind(c.sightingId, c.userId, c.createdAt ?? Date.now(), c.points ?? 0, c.authorPoints ?? 0).run();
}
