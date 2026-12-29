import { deleteExpiredSessions } from './session';

/** Scheduled daily at 02:00 Manila time. */
export async function runNightly(env: Env, now: number): Promise<void> {
  await deleteExpiredSessions(env.DB, now).run();
}
