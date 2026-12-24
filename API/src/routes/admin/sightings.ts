import { Hono } from 'hono';
import { z } from 'zod';
import { ApiError, notFound, readBody, type AppEnv } from '../../http';

const PAGE_SIZE = 50;

export const sightings = new Hono<AppEnv>();

/** Sightings are paged by seenAt, so the page edge is the last row's seenAt. */
sightings.get('/', async (c) => {
  const raw = c.req.query('before');
  let before: number | null = null;
  if (raw !== undefined) {
    before = /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isSafeInteger(before)) throw new ApiError(422, 'VALIDATION', 'before: must be a whole number of milliseconds');
  }

  const rows = await c.env.DB.prepare(
    `SELECT s.id, v.plate_number AS plateNumber, st.name AS stopName, s.note, s.seen_at AS seenAt,
            s.received_at AS receivedAt, s.hidden,
            (SELECT COUNT(*) FROM confirmations cf WHERE cf.sighting_id = s.id) AS confirmations,
            s.user_id AS userId, u.name AS userName, u.email AS userEmail
     FROM sightings s
     JOIN vehicles v ON v.id = s.vehicle_id
     LEFT JOIN stops st ON st.id = s.stop_id
     LEFT JOIN users u ON u.id = s.user_id
     WHERE ?1 IS NULL OR s.seen_at < ?1
     ORDER BY s.seen_at DESC
     LIMIT ?2`,
  ).bind(before, PAGE_SIZE + 1).all<{
    id: string; plateNumber: string; stopName: string | null; note: string; seenAt: number; receivedAt: number;
    hidden: number; confirmations: number; userId: string | null; userName: string | null; userEmail: string | null;
  }>();

  const hasMore = rows.results.length > PAGE_SIZE;
  const page = rows.results.slice(0, PAGE_SIZE);
  return c.json({
    sightings: page.map(({ hidden, ...s }) => ({ ...s, hidden: hidden === 1 })),
    nextBefore: hasMore ? page[page.length - 1]!.seenAt : null,
  });
});

sightings.patch('/:id', async (c) => {
  const { hidden } = await readBody(c, z.object({ hidden: z.boolean() }));
  const row = await c.env.DB.prepare('UPDATE sightings SET hidden = ? WHERE id = ? RETURNING id')
    .bind(hidden ? 1 : 0, c.req.param('id'))
    .first<{ id: string }>();
  if (!row) throw notFound();
  return c.json({ ok: true });
});
