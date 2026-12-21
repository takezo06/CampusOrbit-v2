import { Hono } from 'hono';
import { z } from 'zod';
import { ApiError, readBody, type AppEnv } from '../http';
import {
  CONFIRM_WINDOW_MS, DAILY_POINTS_CAP, MAX_REPORT_AGE_MS, MIN_GAP_MS, POINTS_PER_REPORT, manilaDayStart,
} from '../rules';
import { requireUser } from '../session';

const reportBody = z.object({
  id: z.uuid(),
  vehicleId: z.number().int().positive(),
  stopId: z.number().int().positive(),
  note: z.string().trim().max(200).default(''),
  seenAt: z.number().int().nonnegative(),
  sentAt: z.number().int().nonnegative(),
});

type Stored = { user_id: string | null; seen_at: number; points: number };

export const sightings = new Hono<AppEnv>();

sightings.post('/sightings', async (c) => {
  const user = requireUser(c);
  const body = await readBody(c, reportBody);
  const receivedAt = Date.now();
  const age = body.sentAt - body.seenAt;

  // Lookups share one round trip. The repeat check comes before the age checks, so a
  // report that was accepted once still gets its original answer later.
  const [vehicle, stop, existing] = await c.env.DB.batch<unknown>([
    c.env.DB.prepare('SELECT id FROM vehicles WHERE id = ? AND is_active = 1').bind(body.vehicleId),
    c.env.DB.prepare('SELECT id FROM stops WHERE id = ? AND is_active = 1').bind(body.stopId),
    c.env.DB.prepare('SELECT user_id, seen_at, points FROM sightings WHERE id = ?').bind(body.id),
  ]);
  const stored = existing?.results[0] as Stored | undefined;
  if (stored) {
    if (stored.user_id === user.id) {
      return c.json({ id: body.id, seenAt: stored.seen_at, points: stored.points }, 200);
    }
    throw new ApiError(409, 'ID_TAKEN', 'This report id is already used.');
  }

  if (age < 0) throw new ApiError(422, 'IN_FUTURE', 'This report is dated after it was sent.');
  if (age > MAX_REPORT_AGE_MS) throw new ApiError(422, 'TOO_OLD', 'This report is more than 24 hours old.');
  if (!vehicle?.results.length) {
    throw new ApiError(422, 'UNKNOWN_VEHICLE', 'That vehicle is not in service.');
  }
  if (!stop?.results.length) {
    throw new ApiError(422, 'UNKNOWN_STOP', 'That stop is not in use.');
  }

  // The phone's clock may be wrong, so the time is worked out from when the server received it.
  const seenAt = receivedAt - age;
  // The cooldown check and the insert are one statement, so two requests at once cannot both pass.
  const inserted = await c.env.DB.prepare(
    `INSERT INTO sightings (id, source, user_id, vehicle_id, stop_id, note, seen_at, received_at, points)
     SELECT ?1, 'student', ?2, ?3, ?4, ?5, ?6, ?7,
       CASE WHEN (SELECT COALESCE(SUM(points), 0) FROM sightings
                  WHERE user_id = ?2 AND seen_at >= ?8 AND seen_at < ?8 + 86400000) + ?9 <= ?10
            THEN ?9 ELSE 0 END
     WHERE NOT EXISTS (SELECT 1 FROM sightings
                       WHERE user_id = ?2 AND seen_at > ?6 - ?11 AND seen_at < ?6 + ?11)
     ON CONFLICT (id) DO NOTHING
     RETURNING points`,
  ).bind(
    body.id, user.id, body.vehicleId, body.stopId, body.note, seenAt, receivedAt,
    manilaDayStart(seenAt), POINTS_PER_REPORT, DAILY_POINTS_CAP, MIN_GAP_MS,
  ).first<{ points: number }>();

  if (inserted) return c.json({ id: body.id, seenAt, points: inserted.points }, 201);

  // Nothing was inserted: either the same report arrived twice at once, or the cooldown refused it.
  const owned = await c.env.DB.prepare('SELECT user_id, seen_at, points FROM sightings WHERE id = ?')
    .bind(body.id).first<Stored>();
  if (owned?.user_id === user.id) return c.json({ id: body.id, seenAt: owned.seen_at, points: owned.points }, 200);
  throw new ApiError(409, 'COOLDOWN', 'You can report once every 5 minutes.');
});

sightings.post('/sightings/:id/confirm', async (c) => {
  const user = requireUser(c);
  const id = c.req.param('id');
  const sighting = await c.env.DB.prepare('SELECT user_id, seen_at FROM sightings WHERE id = ? AND hidden = 0')
    .bind(id).first<{ user_id: string | null; seen_at: number }>();
  if (!sighting) throw new ApiError(404, 'NOT_FOUND', 'Not found.');
  if (sighting.user_id === user.id) throw new ApiError(409, 'OWN_SIGHTING', 'You cannot confirm your own sighting.');
  if (Date.now() - sighting.seen_at > CONFIRM_WINDOW_MS) {
    throw new ApiError(422, 'TOO_OLD', 'This sighting is too old to confirm.');
  }

  const [, count] = await c.env.DB.batch<{ n: number }>([
    c.env.DB.prepare(
      'INSERT INTO confirmations (sighting_id, user_id, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING',
    ).bind(id, user.id, Date.now()),
    c.env.DB.prepare('SELECT COUNT(*) AS n FROM confirmations WHERE sighting_id = ?').bind(id),
  ]);
  return c.json({ confirmations: count?.results[0]?.n ?? 0 });
});
