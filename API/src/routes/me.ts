import { Hono } from 'hono';
import { BACKED_UP_AT, BADGES, DAY_MS, MANILA_OFFSET_MS, OLD_AFTER_MS, POINTS_PER_LEVEL, manilaDayStart } from '../../../SHARED/rules';
import { eraseUser } from '../accounts';
import type { AppEnv } from '../http';
import { confirmPointsOnDay, pointsOnDay } from '../points';
import { RECENT_PER_STUDENT } from '../rules';
import { endSession, requireUser } from '../session';

type Recent = {
  id: string; plateNumber: string; stopName: string | null; seenAt: number; points: number; hidden: number;
  confirmations: number; bonus: number;
};
type Reports = { points: number; reportCount: number; stops: number; early: number; backed: number };
type Confirms = { points: number; paid: number };
type Today = { points: number; confirmPoints: number; lastPaidConfirmAt: number | null };
type Leader = { id: string; name: string; points: number };

const HOUR_MS = 3_600_000;
/** Reports seen from 04:00 up to 07:00 in Manila earn the early badge. */
const EARLY_FROM_MS = 4 * HOUR_MS;
const EARLY_UNTIL_MS = 7 * HOUR_MS;

export const me = new Hono<AppEnv>();

/** Shows a student as first name and last initial, e.g. "Sam Reyes Cruz" becomes "Sam C.". */
function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] ?? '';
  const last = parts[parts.length - 1] ?? '';
  return `${parts[0]} ${Array.from(last)[0]?.toUpperCase() ?? ''}.`;
}

const levelOf = (points: number) => Math.floor(points / POINTS_PER_LEVEL) + 1;

me.get('/me', async (c) => {
  const user = c.var.user;
  if (!user) return c.json({ user: null });

  const now = Date.now();
  const [reports, confirms, today, confirmed, recent] = await c.env.DB.batch<unknown>([
    // Everything their own sightings earned, and what the badges need to know about them.
    c.env.DB.prepare(
      `SELECT COALESCE(SUM(points + bonus), 0) AS points, COUNT(*) AS reportCount, COUNT(DISTINCT stop_id) AS stops,
              COUNT(*) FILTER (WHERE time_of_day >= ${EARLY_FROM_MS} AND time_of_day < ${EARLY_UNTIL_MS}) AS early,
              COUNT(*) FILTER (WHERE confirmations >= ${BACKED_UP_AT}) AS backed
       FROM (SELECT s.points, s.stop_id, (s.seen_at + ${MANILA_OFFSET_MS}) % ${DAY_MS} AS time_of_day,
                    (SELECT COUNT(*) FROM confirmations WHERE sighting_id = s.id) AS confirmations,
                    (SELECT COALESCE(SUM(author_points), 0) FROM confirmations WHERE sighting_id = s.id) AS bonus
             FROM sightings s WHERE s.user_id = ? AND s.hidden = 0)`,
    ).bind(user.id),
    // CROSS JOIN makes SQLite start from the student's confirmations, here and below.
    c.env.DB.prepare(
      `SELECT COALESCE(SUM(cf.points), 0) AS points, COUNT(*) AS paid
       FROM confirmations cf CROSS JOIN sightings s ON s.id = cf.sighting_id
       WHERE cf.user_id = ? AND cf.points > 0 AND s.hidden = 0`,
    ).bind(user.id),
    // The last paid confirmation may be yesterday's: the wait after it goes on past midnight.
    c.env.DB.prepare(
      `SELECT ${pointsOnDay('?1', '?2')} AS points, ${confirmPointsOnDay('?1', '?2')} AS confirmPoints,
              (SELECT created_at FROM confirmations WHERE user_id = ?1 AND points > 0
               ORDER BY created_at DESC LIMIT 1) AS lastPaidConfirmAt`,
    ).bind(user.id, manilaDayStart(now)),
    // Nothing is confirmed before it is seen, so the first condition only lets the index help.
    c.env.DB.prepare(
      `SELECT s.id FROM confirmations cf CROSS JOIN sightings s ON s.id = cf.sighting_id
       WHERE cf.user_id = ?1 AND cf.created_at >= ?2 AND s.seen_at >= ?2`,
    ).bind(user.id, now - OLD_AFTER_MS),
    c.env.DB.prepare(
      `SELECT s.id, v.plate_number AS plateNumber, st.name AS stopName, s.seen_at AS seenAt, s.points, s.hidden,
              (SELECT COUNT(*) FROM confirmations WHERE sighting_id = s.id) AS confirmations,
              (SELECT COALESCE(SUM(author_points), 0) FROM confirmations WHERE sighting_id = s.id) AS bonus
       FROM sightings s
       JOIN vehicles v ON v.id = s.vehicle_id
       LEFT JOIN stops st ON st.id = s.stop_id
       WHERE s.user_id = ?
       ORDER BY s.seen_at DESC
       LIMIT ?`,
    ).bind(user.id, RECENT_PER_STUDENT),
  ]) as [D1Result<Reports>, D1Result<Confirms>, D1Result<Today>, D1Result<{ id: string }>, D1Result<Recent>];
  // These three always give one row.
  const own = reports.results[0]!;
  const others = confirms.results[0]!;
  const points = own.points + others.points;
  const have: Record<(typeof BADGES)[number]['id'], number> = {
    first: own.reportCount,
    regular: own.reportCount,
    loop: own.stops,
    early: own.early,
    backed: own.backed,
    eyes: others.paid,
  };

  return c.json({
    user,
    points,
    level: levelOf(points),
    pointsToNextLevel: POINTS_PER_LEVEL - (points % POINTS_PER_LEVEL),
    reportCount: own.reportCount,
    serverTime: now,
    today: today.results[0]!,
    confirmed: confirmed.results.map((r) => r.id),
    badges: BADGES.map(({ id, need }) => ({ id, have: Math.min(have[id], need), need })),
    recent: recent.results.map((r) => ({
      id: r.id,
      plateNumber: r.plateNumber,
      stopName: r.stopName,
      seenAt: r.seenAt,
      // Hidden reports count for nothing, so the list shows 0 for them too.
      points: r.hidden ? 0 : r.points,
      bonus: r.hidden ? 0 : r.bonus,
      confirmations: r.confirmations,
      hidden: r.hidden === 1,
    })),
  });
});

/** Deletes the account. Signing in again later starts a new one. */
me.delete('/me', async (c) => {
  await eraseUser(c.env.DB, requireUser(c).id, Date.now());
  await endSession(c);
  return c.json({ ok: true });
});

/**
 * Counts only what was received or confirmed before today. If a new report counted at once, comparing
 * this list with the public sightings would show which student had just reported, and from which stop.
 *
 * Points are shown only on the caller's own row. Everyone has a place of their own, because a shared
 * place would tell a student that someone has exactly their points.
 */
me.get('/leaderboard', async (c) => {
  const user = requireUser(c);
  const rows = await c.env.DB.prepare(
    `WITH earned (user_id, points) AS (
       SELECT user_id, points FROM sightings WHERE hidden = 0 AND received_at < ?1
       UNION ALL
       SELECT cf.user_id, cf.points FROM confirmations cf JOIN sightings s ON s.id = cf.sighting_id
       WHERE s.hidden = 0 AND cf.points > 0 AND cf.created_at < ?1
       UNION ALL
       SELECT s.user_id, cf.author_points FROM confirmations cf JOIN sightings s ON s.id = cf.sighting_id
       WHERE s.hidden = 0 AND cf.author_points > 0 AND cf.created_at < ?1
     )
     SELECT u.id, u.name, SUM(e.points) AS points
     FROM earned e JOIN users u ON u.id = e.user_id
     WHERE u.suspended = 0 AND u.deleted_at IS NULL
     GROUP BY u.id
     HAVING SUM(e.points) > 0
     ORDER BY SUM(e.points) DESC, u.name, u.id
     LIMIT 10`,
  ).bind(manilaDayStart(Date.now())).all<Leader>();

  return c.json({
    leaders: rows.results.map((row, index) => {
      const isYou = row.id === user.id;
      const leader = { rank: index + 1, name: shortName(row.name), level: levelOf(row.points), isYou };
      return isYou ? { ...leader, points: row.points } : leader;
    }),
  });
});
