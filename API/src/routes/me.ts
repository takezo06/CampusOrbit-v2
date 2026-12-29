import { Hono } from 'hono';
import { POINTS_PER_LEVEL, manilaDayStart } from '../../../SHARED/rules';
import type { AppEnv } from '../http';
import { RECENT_PER_STUDENT } from '../rules';
import { requireUser } from '../session';

type Recent = { id: string; plateNumber: string; stopName: string | null; seenAt: number; points: number; hidden: number };
type Totals = { points: number; reportCount: number };
type Leader = { id: string; name: string; points: number };

export const me = new Hono<AppEnv>();

/** Shows a student as first name and last initial, e.g. "Sam Reyes Cruz" becomes "Sam C.". */
function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] ?? '';
  const last = parts[parts.length - 1] ?? '';
  return `${parts[0]} ${Array.from(last)[0]?.toUpperCase() ?? ''}.`;
}

me.get('/me', async (c) => {
  const user = c.var.user;
  if (!user) return c.json({ user: null });

  const [totals, recent] = await c.env.DB.batch([
    c.env.DB.prepare(
      'SELECT COALESCE(SUM(points), 0) AS points, COUNT(*) AS reportCount FROM sightings WHERE user_id = ? AND hidden = 0',
    ).bind(user.id),
    c.env.DB.prepare(
      `SELECT s.id, v.plate_number AS plateNumber, st.name AS stopName, s.seen_at AS seenAt, s.points, s.hidden
       FROM sightings s
       JOIN vehicles v ON v.id = s.vehicle_id
       LEFT JOIN stops st ON st.id = s.stop_id
       WHERE s.user_id = ?
       ORDER BY s.seen_at DESC
       LIMIT ?`,
    ).bind(user.id, RECENT_PER_STUDENT),
  ]);
  const { points, reportCount } = (totals?.results[0] ?? { points: 0, reportCount: 0 }) as Totals;

  return c.json({
    user,
    points,
    level: Math.floor(points / POINTS_PER_LEVEL) + 1,
    pointsToNextLevel: POINTS_PER_LEVEL - (points % POINTS_PER_LEVEL),
    reportCount,
    recent: ((recent?.results ?? []) as Recent[]).map((r) => ({
      id: r.id,
      plateNumber: r.plateNumber,
      stopName: r.stopName,
      seenAt: r.seenAt,
      // Hidden reports count for nothing, so the list shows 0 for them too.
      points: r.hidden ? 0 : r.points,
      hidden: r.hidden === 1,
    })),
  });
});

/**
 * Counts only reports received before today. If a new report counted at once, comparing this list
 * with the public sightings would show which student had just reported, and from which stop.
 */
me.get('/leaderboard', async (c) => {
  const user = requireUser(c);
  const rows = await c.env.DB.prepare(
    `SELECT u.id, u.name, SUM(s.points) AS points
     FROM users u JOIN sightings s ON s.user_id = u.id
     WHERE s.hidden = 0 AND u.suspended = 0 AND s.received_at < ?
     GROUP BY u.id
     HAVING SUM(s.points) > 0
     ORDER BY points DESC, u.name, u.id
     LIMIT 10`,
  ).bind(manilaDayStart(Date.now())).all<Leader>();

  // Ties share a rank, so 50, 30, 30, 10 gives 1, 2, 2, 4.
  let previous: { points: number; rank: number } | undefined;
  const leaders = rows.results.map((row, index) => {
    const rank = previous && previous.points === row.points ? previous.rank : index + 1;
    previous = { points: row.points, rank };
    return { rank, name: shortName(row.name), points: row.points, isYou: row.id === user.id };
  });
  return c.json({ leaders });
});
