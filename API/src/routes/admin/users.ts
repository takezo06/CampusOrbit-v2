import { Hono } from 'hono';
import { z } from 'zod';
import { ApiError, notFound, readBody, type AppEnv } from '../../http';
import { deleteSessionsOf, isAdminEmail } from '../../session';

const MAX_USERS = 50;

export const users = new Hono<AppEnv>();

/** LIKE treats % and _ as wildcards, so escape them and the escape character itself. */
function likePattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
}

users.get('/', async (c) => {
  const pattern = likePattern((c.req.query('search') ?? '').trim());
  const rows = await c.env.DB.prepare(
    `SELECT u.id, u.name, u.email, u.suspended,
            (SELECT COUNT(*) FROM sightings s WHERE s.user_id = u.id AND s.hidden = 0) AS reportCount
     FROM users u
     WHERE u.deleted_at IS NULL AND (u.name LIKE ?1 ESCAPE '\\' OR u.email LIKE ?1 ESCAPE '\\')
     ORDER BY u.name, u.id
     LIMIT ?2`,
  ).bind(pattern, MAX_USERS).all<{ id: string; name: string; email: string; suspended: number; reportCount: number }>();

  return c.json({
    users: rows.results.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      isAdmin: isAdminEmail(c.env, u.email),
      suspended: u.suspended === 1,
      reportCount: u.reportCount,
    })),
  });
});

users.patch('/:id', async (c) => {
  const id = c.req.param('id');
  const { suspended } = await readBody(c, z.object({ suspended: z.boolean() }));
  const user = await c.env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(id).first<{ email: string }>();
  if (!user) throw notFound();
  if (suspended && isAdminEmail(c.env, user.email)) {
    throw new ApiError(409, 'CANNOT_SUSPEND_ADMIN', 'Admins cannot be suspended.');
  }

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare('UPDATE users SET suspended = ? WHERE id = ?').bind(suspended ? 1 : 0, id),
  ];
  // Suspending signs the user out at once; unsuspending leaves them to sign in again.
  if (suspended) statements.push(deleteSessionsOf(c.env.DB, id));
  await c.env.DB.batch(statements);
  return c.json({ ok: true });
});
