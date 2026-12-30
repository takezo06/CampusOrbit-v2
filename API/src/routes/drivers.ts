import { Hono } from 'hono';
import { z } from 'zod';
import { COMMENT_MAX, DRIVER_TAGS, MANILA_OFFSET_MS, MAX_STARS } from '../../../SHARED/rules';
import { DRIVER_COLUMNS, recountRatings, toDriver, type DriverRow, type TagId } from '../drivers';
import { notFound, readBody, readId, type AppEnv } from '../http';
import { REVIEW_PAGE } from '../rules';
import { requireUser } from '../session';

type Rating = { id: string; stars: number; tags: string; comment: string };
type OwnRow = Rating & { hidden: number };

const OWN_RATING = 'id, stars, tags, comment, hidden';
const toOwnRating = (row: OwnRow) => ({ ...row, tags: JSON.parse(row.tags) as TagId[], hidden: row.hidden === 1 });

const ratingBody = z.object({
  stars: z.number().int().min(1).max(MAX_STARS),
  tags: z.array(z.enum(DRIVER_TAGS.map(({ id }) => id)))
    .refine((tags) => new Set(tags).size === tags.length, 'choose each one only once')
    .default([]),
  comment: z.string().trim().max(COMMENT_MAX).default(''),
});

/** A driver is public only while their vehicle is in service. */
const PUBLIC_DRIVER = 'drivers JOIN vehicles v ON v.id = drivers.vehicle_id AND v.is_active = 1';

export const drivers = new Hono<AppEnv>();

/** Public, so nothing here may identify a student. mine is only ever the caller's own rating. */
drivers.get('/drivers/:id', async (c) => {
  const id = readId(c);
  const db = c.env.DB;
  const [found, chosen, own] = await db.batch([
    db.prepare(
      `SELECT ${DRIVER_COLUMNS}, v.id AS vehicleId, v.plate_number AS plateNumber, v.body_number AS bodyNumber
       FROM ${PUBLIC_DRIVER} WHERE drivers.id = ?`,
    ).bind(id),
    db.prepare('SELECT stars, tags, COUNT(*) AS count FROM driver_ratings WHERE driver_id = ? AND hidden = 0 GROUP BY stars, tags').bind(id),
    db.prepare(`SELECT ${OWN_RATING} FROM driver_ratings WHERE driver_id = ? AND user_id = ?`).bind(id, c.var.user?.id ?? null),
  ]) as [
    D1Result<DriverRow & { vehicleId: number; plateNumber: string; bodyNumber: string }>,
    D1Result<{ stars: number; tags: string; count: number }>,
    D1Result<OwnRow>,
  ];
  const row = found.results[0];
  if (!row) throw notFound();

  const groups = chosen.results.map((group) => ({ ...group, tags: JSON.parse(group.tags) as TagId[] }));
  const count = (matches: (group: (typeof groups)[number]) => boolean) =>
    groups.filter(matches).reduce((sum, group) => sum + group.count, 0);
  const mine = own.results[0];
  return c.json({
    driver: toDriver(row),
    vehicle: { id: row.vehicleId, plateNumber: row.plateNumber, bodyNumber: row.bodyNumber },
    stars: Array.from({ length: MAX_STARS }, (_, i) => MAX_STARS - i)
      .map((stars) => ({ stars, count: count((group) => group.stars === stars) })),
    tags: DRIVER_TAGS.map((tag) => ({ id: tag.id, count: count((group) => group.tags.includes(tag.id)) }))
      .filter((tag) => tag.count > 0)
      .sort((a, b) => b.count - a.count),
    mine: mine ? toOwnRating(mine) : null,
  });
});

/**
 * Last changed first. before: the id of the last review already listed. It still works when that review
 * was hidden since. When it was changed since, it is now at the front, so the list starts again behind
 * it: a page may repeat reviews, but never skips one.
 *
 * Only the month is given, because the exact time could tell a driver which passenger wrote a review.
 */
drivers.get('/drivers/:id/reviews', async (c) => {
  const id = readId(c);
  const before = c.req.query('before');
  const db = c.env.DB;

  const [driver, edge] = await Promise.all([
    db.prepare(`SELECT 1 FROM ${PUBLIC_DRIVER} WHERE drivers.id = ?`).bind(id).first(),
    before === undefined
      ? null
      : db.prepare('SELECT updated_at AS updatedAt, id FROM driver_ratings WHERE id = ? AND driver_id = ?').bind(before, id)
        .first<{ updatedAt: number; id: string }>(),
  ]);
  if (!driver || (before !== undefined && !edge)) throw notFound();

  const older = edge ? 'AND (updated_at, id) < (?, ?)' : '';
  const rows = await db.prepare(
    `SELECT id, stars, tags, comment, updated_at AS updatedAt FROM driver_ratings
     WHERE driver_id = ? AND hidden = 0 ${older}
     ORDER BY updated_at DESC, id DESC
     LIMIT ?`,
  ).bind(id, ...(edge ? [edge.updatedAt, edge.id] : []), REVIEW_PAGE + 1).all<Rating & { updatedAt: number }>();

  const reviews = rows.results.slice(0, REVIEW_PAGE).map(({ updatedAt, tags, ...review }) => ({
    ...review,
    tags: JSON.parse(tags) as TagId[],
    month: new Date(updatedAt + MANILA_OFFSET_MS).toISOString().slice(0, 7),
  }));
  const hasMore = rows.results.length > REVIEW_PAGE;
  return c.json({ reviews, nextBefore: hasMore ? reviews[reviews.length - 1]!.id : null });
});

/** The address changes with the photo, so a phone may keep it. */
drivers.get('/drivers/:id/photo', async (c) => {
  const row = await c.env.DB.prepare(`SELECT photo, photo_type AS type FROM ${PUBLIC_DRIVER} WHERE drivers.id = ?`)
    .bind(readId(c)).first<{ photo: number[] | null; type: string }>();
  if (!row?.photo) throw notFound();
  return c.body(new Uint8Array(row.photo), 200, { 'Content-Type': row.type, 'Cache-Control': 'private, max-age=86400' });
});

drivers.put('/drivers/:id/rating', async (c) => {
  const user = requireUser(c);
  const id = readId(c);
  const { stars, tags, comment } = await readBody(c, ratingBody);

  // The check and the write are one statement, so nothing is stored for a driver who was just removed.
  // A rating that an admin hid stays hidden, so hidden is not among the columns that change.
  const [saved] = await c.env.DB.batch<OwnRow>([
    c.env.DB.prepare(
      `INSERT INTO driver_ratings (id, driver_id, user_id, stars, tags, comment, created_at, updated_at)
       SELECT ?1, drivers.id, ?3, ?4, ?5, ?6, ?7, ?7 FROM ${PUBLIC_DRIVER} WHERE drivers.id = ?2
       ON CONFLICT (driver_id, user_id) DO UPDATE SET
         stars = excluded.stars, tags = excluded.tags, comment = excluded.comment, updated_at = excluded.updated_at
       RETURNING ${OWN_RATING}`,
    ).bind(crypto.randomUUID(), id, user.id, stars, JSON.stringify(tags), comment, Date.now()),
    recountRatings(c.env.DB, id),
  ]);
  const mine = saved?.results[0];
  if (!mine) throw notFound();
  return c.json({ mine: toOwnRating(mine) });
});
