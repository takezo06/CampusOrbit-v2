import { Hono, type Context } from 'hono';
import { z } from 'zod';
import {
  BACKED_UP_AT, BACKED_UP_POINTS, COOLDOWN_MS, DAY_MS, NOTE_MAX, OLD_AFTER_MS, POINTS_PER_CONFIRM, POINTS_PER_REPORT, manilaDayStart,
} from '../../../SHARED/rules';
import { ApiError, notFound, readBody, type AppEnv } from '../http';
import { cutToConfirmDay, cutToDay } from '../points';
import { LATE_AFTER_MS, LATE_PER_DAY, MAX_REPORT_AGE_MS, MIN_GAP_MS } from '../rules';
import { requireUser } from '../session';

const reportBody = z.object({
  id: z.uuid(),
  /** Who saved the report. Older versions of the website do not send it. */
  userId: z.string().optional(),
  vehicleId: z.number().int().positive(),
  stopId: z.number().int().positive(),
  note: z.string().trim().max(NOTE_MAX).default(''),
  seenAt: z.number().int().nonnegative(),
  sentAt: z.number().int().nonnegative(),
});

type Stored = { userId: string | null; seenAt: number; points: number };

const findStored = (db: D1Database, id: string) =>
  db.prepare('SELECT user_id AS userId, seen_at AS seenAt, points FROM sightings WHERE id = ?').bind(id);

/** Answers a report that is already stored: its own student gets the first result again, anyone else is refused. */
function answerRepeat(c: Context<AppEnv>, id: string, stored: Stored, userId: string): Response {
  if (stored.userId !== userId) throw new ApiError(409, 'ID_TAKEN', 'This report id is already used.');
  return c.json({ id, seenAt: stored.seenAt, points: stored.points }, 200);
}

export const sightings = new Hono<AppEnv>();

sightings.post('/sightings', async (c) => {
  const user = requireUser(c);
  const body = await readBody(c, reportBody);
  // On a shared phone, someone else may have signed in while this report was waiting. The website
  // keeps a report waiting after a 401, so it is sent when its own student signs in again.
  if (body.userId && body.userId !== user.id) {
    throw new ApiError(401, 'OTHER_ACCOUNT', 'This report was saved by another student.');
  }
  const receivedAt = Date.now();
  const age = body.sentAt - body.seenAt;

  // Lookups share one round trip. The repeat check comes before the age checks, so a
  // report that was accepted once still gets its original answer later.
  const [vehicle, stop, existing] = await c.env.DB.batch<unknown>([
    c.env.DB.prepare('SELECT id FROM vehicles WHERE id = ? AND is_active = 1').bind(body.vehicleId),
    c.env.DB.prepare('SELECT id FROM stops WHERE id = ? AND is_active = 1').bind(body.stopId),
    findStored(c.env.DB, body.id),
  ]);
  const stored = existing?.results[0] as Stored | undefined;
  if (stored) return answerRepeat(c, body.id, stored, user.id);

  if (age < 0) throw new ApiError(422, 'IN_FUTURE', 'This report is dated after it was sent.');
  if (age > MAX_REPORT_AGE_MS) throw new ApiError(422, 'TOO_OLD', `This report is more than ${MAX_REPORT_AGE_MS / 3_600_000} hours old.`);
  if (!vehicle?.results.length) {
    throw new ApiError(422, 'UNKNOWN_VEHICLE', 'That vehicle is not in service.');
  }
  if (!stop?.results.length) {
    throw new ApiError(422, 'UNKNOWN_STOP', 'That stop is not in use.');
  }

  // The phone's clock may be wrong, so the time is worked out from when the server received it.
  const seenAt = receivedAt - age;
  // Late reports received in the last 24 hours. None was seen more than 48 hours ago, and saying so lets the index help.
  const lateCount = `SELECT COUNT(*) FROM sightings
                     WHERE user_id = ?2 AND seen_at > ?7 - ${DAY_MS} - ${MAX_REPORT_AGE_MS}
                       AND received_at > ?7 - ${DAY_MS} AND received_at - seen_at > ${LATE_AFTER_MS}`;
  // The limits and the insert are one statement, so two requests at once cannot both pass.
  const inserted = await c.env.DB.prepare(
    `INSERT INTO sightings (id, source, user_id, vehicle_id, stop_id, note, seen_at, received_at, points)
     SELECT ?1, 'student', ?2, ?3, ?4, ?5, ?6, ?7,
       ${cutToDay(POINTS_PER_REPORT, '?2', '?8')}
     WHERE NOT EXISTS (SELECT 1 FROM sightings
                       WHERE user_id = ?2 AND seen_at > ?6 - ?9 AND seen_at < ?6 + ?9)
       AND (?7 - ?6 <= ${LATE_AFTER_MS} OR (${lateCount}) < ${LATE_PER_DAY})
     ON CONFLICT (id) DO NOTHING
     RETURNING points`,
  ).bind(
    body.id, user.id, body.vehicleId, body.stopId, body.note, seenAt, receivedAt,
    manilaDayStart(seenAt), MIN_GAP_MS,
  ).first<{ points: number }>();

  if (inserted) return c.json({ id: body.id, seenAt, points: inserted.points }, 201);

  // Nothing was inserted: the same report arrived twice at once, or one of the limits refused it.
  const raced = await findStored(c.env.DB, body.id).first<Stored>();
  if (raced) return answerRepeat(c, body.id, raced, user.id);
  const tooClose = await c.env.DB.prepare('SELECT 1 FROM sightings WHERE user_id = ?1 AND seen_at > ?2 - ?3 AND seen_at < ?2 + ?3')
    .bind(user.id, seenAt, MIN_GAP_MS).first();
  if (!tooClose) {
    throw new ApiError(422, 'TOO_MANY_LATE', `Only ${LATE_PER_DAY} late reports are accepted in 24 hours.`);
  }
  throw new ApiError(409, 'COOLDOWN', `You can report once every ${COOLDOWN_MS / 60_000} minutes.`);
});

type Confirmed = { confirmations: number; points: number };

/** What a student who already confirmed a sighting is told: its count now, and the points they got then. */
const findConfirmed = (db: D1Database, sightingId: string, userId: string) =>
  db.prepare(
    `SELECT (SELECT COUNT(*) FROM confirmations WHERE sighting_id = ?1) AS confirmations, points
     FROM confirmations WHERE sighting_id = ?1 AND user_id = ?2`,
  ).bind(sightingId, userId);

sightings.post('/sightings/:id/confirm', async (c) => {
  const user = requireUser(c);
  const id = c.req.param('id');
  const now = Date.now();

  // The repeat check comes first, so a confirmation that was accepted once still gets its answer
  // when the sighting has become old or hidden since.
  const [existing, found] = await c.env.DB.batch<unknown>([
    findConfirmed(c.env.DB, id, user.id),
    c.env.DB.prepare('SELECT user_id AS userId, seen_at AS seenAt FROM sightings WHERE id = ? AND hidden = 0').bind(id),
  ]);
  const repeat = existing?.results[0] as Confirmed | undefined;
  if (repeat) return c.json(repeat);

  const sighting = found?.results[0] as { userId: string | null; seenAt: number } | undefined;
  if (!sighting) throw notFound();
  if (sighting.userId === user.id) throw new ApiError(409, 'OWN_SIGHTING', 'You cannot confirm your own sighting.');
  if (now - sighting.seenAt > OLD_AFTER_MS) {
    throw new ApiError(422, 'TOO_OLD', 'This sighting is too old to confirm.');
  }

  // The limits, the bonus and the insert are one statement, so requests at once cannot all be paid.
  // What the confirming student gets must not depend on who reported the sighting: they could then
  // work out that two sightings share a reporter.
  const [, saved] = await c.env.DB.batch<Confirmed>([
    c.env.DB.prepare(
      `INSERT INTO confirmations (sighting_id, user_id, created_at, points, author_points)
       SELECT s.id, ?2, ?3,
         CASE WHEN EXISTS (SELECT 1 FROM confirmations WHERE user_id = ?2 AND created_at > ?3 - ${COOLDOWN_MS} AND points > 0)
              THEN 0 ELSE ${cutToConfirmDay(POINTS_PER_CONFIRM, '?2', '?4')} END,
         CASE WHEN s.user_id IS NOT NULL
               AND (SELECT COUNT(*) FROM confirmations WHERE sighting_id = s.id) = ${BACKED_UP_AT - 1}
               AND NOT EXISTS (SELECT 1 FROM confirmations WHERE sighting_id = s.id AND author_points > 0)
              THEN ${cutToDay(BACKED_UP_POINTS, 's.user_id', '?4')} ELSE 0 END
       FROM sightings s
       WHERE s.id = ?1 AND s.hidden = 0
       ON CONFLICT DO NOTHING`,
    ).bind(id, user.id, now, manilaDayStart(now)),
    // Also answers a copy of this request that got here first.
    findConfirmed(c.env.DB, id, user.id),
  ]);
  const confirmed = saved?.results[0];
  // Hidden between the check and the insert.
  if (!confirmed) throw notFound();
  return c.json(confirmed);
});
