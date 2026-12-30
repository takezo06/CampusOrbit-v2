import { env, exports } from 'cloudflare:workers';
import { recountRatings } from '../src/drivers';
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

/** Inserts a driver directly, and returns their id. */
export async function addDriver(vehicleId = 1, nickname = 'Mang Boy'): Promise<number> {
  const id = await env.DB.prepare('INSERT INTO drivers (vehicle_id, nickname) VALUES (?, ?) RETURNING id')
    .bind(vehicleId, nickname).first<number>('id');
  return id!;
}

/** Inserts a rating directly, at any time, and updates the driver's average. */
export async function addRating(r: {
  driverId: number; userId: string; stars?: number; tags?: string[]; comment?: string; hidden?: 0 | 1; updatedAt?: number;
}): Promise<string> {
  const id = crypto.randomUUID();
  const at = r.updatedAt ?? Date.now();
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO driver_ratings (id, driver_id, user_id, stars, tags, comment, hidden, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(id, r.driverId, r.userId, r.stars ?? 5, JSON.stringify(r.tags ?? []), r.comment ?? '', r.hidden ?? 0, at, at),
    recountRatings(env.DB, r.driverId),
  ]);
  return id;
}

/** Adds this many students with one rating each. Returns the ids of the ratings. */
export async function addRatings(driverId: number, count: number, updatedAt: (i: number) => number): Promise<string[]> {
  const ids: string[] = [];
  for (let i = 0; i < count; i++) {
    const { id: userId } = await signedIn(`rater${driverId}.${i}@up.edu.ph`);
    ids.push(await addRating({ driverId, userId, updatedAt: updatedAt(i) }));
  }
  return ids;
}

const base64 = (bytes: number[], size: number) => btoa(String.fromCharCode(...bytes).padEnd(size, '\0'));
/** The start of a real file of each kind, filled up to `size` bytes. */
export const webp = (size = 100) => base64([...'RIFF\0\0\0\0WEBP'].map((ch) => ch.charCodeAt(0)), size);
export const jpeg = (size = 100) => base64([0xff, 0xd8, 0xff, 0xe0], size);
