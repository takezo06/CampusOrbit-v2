/** Scheduled daily at 02:00 Manila time. */
export async function runNightly(env: Env, now: number): Promise<void> {
  // Usual times are rebuilt from scratch, so a stop or hour that stopped happening is dropped.
  // Both steps run in one batch so readers never see a half-rebuilt table.
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now),
    env.DB.prepare('DELETE FROM usual_times'),
    env.DB.prepare(
      `INSERT INTO usual_times (stop_id, hour, days_seen)
       SELECT stop_id, CAST(strftime('%H', seen_at / 1000 + 28800, 'unixepoch') AS INTEGER),
              COUNT(DISTINCT (seen_at + 28800000) / 86400000)
       FROM sightings
       WHERE hidden = 0 AND stop_id IS NOT NULL AND seen_at >= ?
       GROUP BY 1, 2
       HAVING COUNT(DISTINCT (seen_at + 28800000) / 86400000) >= 3`,
    ).bind(now - 28 * 86_400_000),
  ]);
}
