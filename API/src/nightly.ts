import { USUAL_TIMES_DAYS } from '../../SHARED/rules';
import { DAY_MS, MANILA_OFFSET_MS, USUAL_TIMES_MIN_DAYS } from './rules';
import { deleteExpiredSessions } from './session';

/** Scheduled daily at 02:00 Manila time. */
export async function runNightly(env: Env, now: number): Promise<void> {
  // Usual times are rebuilt from scratch, so a stop or hour that stopped happening is dropped.
  // Everything runs in one batch so readers never see a half-rebuilt table.
  await env.DB.batch([
    deleteExpiredSessions(env.DB, now),
    env.DB.prepare('DELETE FROM usual_times'),
    // The numbers are written into the SQL because D1 binds them as decimals, which would break the whole-day division.
    env.DB.prepare(
      `INSERT INTO usual_times (stop_id, hour, days_seen)
       SELECT stop_id, CAST(strftime('%H', (seen_at + ${MANILA_OFFSET_MS}) / 1000, 'unixepoch') AS INTEGER),
              COUNT(DISTINCT (seen_at + ${MANILA_OFFSET_MS}) / ${DAY_MS}) AS days
       FROM sightings
       WHERE hidden = 0 AND stop_id IS NOT NULL AND seen_at >= ?
       GROUP BY 1, 2
       HAVING days >= ${USUAL_TIMES_MIN_DAYS}`,
    ).bind(now - USUAL_TIMES_DAYS * DAY_MS),
  ]);
}
