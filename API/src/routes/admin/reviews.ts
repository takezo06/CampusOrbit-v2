import { Hono } from 'hono';
import { z } from 'zod';
import { recountRatings, type TagId } from '../../drivers';
import { notFound, readBody, type AppEnv } from '../../http';

const PAGE_SIZE = 50;

type Row = {
  id: string; nickname: string; plateNumber: string; stars: number; tags: string; comment: string;
  updatedAt: number; hidden: number; userName: string; userEmail: string;
};

export const reviews = new Hono<AppEnv>();

/** Paged like a driver's own reviews: before is the id of the last review already listed. */
reviews.get('/', async (c) => {
  const before = c.req.query('before');
  const edge = before === undefined
    ? null
    : await c.env.DB.prepare('SELECT updated_at AS updatedAt, id FROM driver_ratings WHERE id = ?').bind(before)
      .first<{ updatedAt: number; id: string }>();
  if (before !== undefined && !edge) throw notFound();

  // CROSS JOIN makes SQLite start from the newest reviews, so it reads one page and not every review.
  const rows = await c.env.DB.prepare(
    `SELECT r.id, d.nickname, v.plate_number AS plateNumber, r.stars, r.tags, r.comment, r.updated_at AS updatedAt, r.hidden,
            u.name AS userName, u.email AS userEmail
     FROM driver_ratings r
     CROSS JOIN drivers d ON d.id = r.driver_id
     CROSS JOIN vehicles v ON v.id = d.vehicle_id
     CROSS JOIN users u ON u.id = r.user_id
     ${edge ? 'WHERE (r.updated_at, r.id) < (?, ?)' : ''}
     ORDER BY r.updated_at DESC, r.id DESC
     LIMIT ?`,
  ).bind(...(edge ? [edge.updatedAt, edge.id] : []), PAGE_SIZE + 1).all<Row>();

  const page = rows.results.slice(0, PAGE_SIZE);
  return c.json({
    reviews: page.map((row) => ({ ...row, tags: JSON.parse(row.tags) as TagId[], hidden: row.hidden === 1 })),
    nextBefore: rows.results.length > PAGE_SIZE ? page[page.length - 1]!.id : null,
  });
});

reviews.patch('/:id', async (c) => {
  const id = c.req.param('id');
  const { hidden } = await readBody(c, z.object({ hidden: z.boolean() }));
  // A review never moves to another driver, so this cannot be out of date below.
  const driverId = await c.env.DB.prepare('SELECT driver_id FROM driver_ratings WHERE id = ?').bind(id).first<number>('driver_id');
  if (driverId === null) throw notFound();
  const [changed] = await c.env.DB.batch([
    c.env.DB.prepare('UPDATE driver_ratings SET hidden = ? WHERE id = ? RETURNING id').bind(hidden ? 1 : 0, id),
    recountRatings(c.env.DB, driverId),
  ]);
  // The driver was removed in between.
  if (!changed?.results.length) throw notFound();
  return c.json({ ok: true });
});
