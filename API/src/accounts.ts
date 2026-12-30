import { EMAIL_DOMAIN } from '../../SHARED/rules';
import { deleteRatingsOf } from './drivers';
import { ApiError } from './http';
import { deleteSessionsOf } from './session';

/** The email in lower case, or 403 WRONG_DOMAIN when it is not a UP address. */
export function campusEmail(raw: string): string {
  const email = raw.toLowerCase();
  if (!email.endsWith(`@${EMAIL_DOMAIN}`)) throw wrongDomain();
  return email;
}

export const wrongDomain = () => new ApiError(403, 'WRONG_DOMAIN', `Please use your @${EMAIL_DOMAIN} account.`);

/**
 * Forgets who a student was and signs them out everywhere. Their sightings and confirmations stay for everyone
 * else. The notes go, because students write those themselves and may have named someone. Their ratings of drivers
 * go too: otherwise a new account could rate the same driver again, and again.
 */
export async function eraseUser(db: D1Database, userId: string, now: number): Promise<void> {
  await db.batch([
    db.prepare(
      `UPDATE users SET google_sub = NULL, email = id || '@deleted.invalid', name = 'Deleted student', deleted_at = ?2
       WHERE id = ?1`,
    ).bind(userId, now),
    db.prepare("UPDATE sightings SET note = '' WHERE user_id = ?").bind(userId),
    ...deleteRatingsOf(db, userId),
    deleteSessionsOf(db, userId),
  ]);
}

export type Profile = { sub: string | null; email: string; name: string | null };

/** Creates the user on first sign-in, and keeps their name and email up to date after that. */
export async function saveUser(db: D1Database, profile: Profile): Promise<{ id: string; suspended: boolean }> {
  const { sub, email } = profile;
  const name = profile.name?.trim() || email.slice(0, email.indexOf('@'));

  // The same address with another Google id means the university gave it to someone new. The previous
  // owner keeps their account and reports, but not the address or their open sessions.
  if (sub) {
    const previousOwner = 'email = ?1 AND google_sub <> ?2';
    await db.batch([
      db.prepare(`DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE ${previousOwner})`).bind(email, sub),
      db.prepare(`UPDATE users SET email = id || '@former.invalid' WHERE ${previousOwner}`).bind(email, sub),
    ]);
  }

  // Google's sub never changes but an email can, so someone with a new address keeps their account.
  const known = await db.prepare('UPDATE users SET email = ?2, name = ?3 WHERE google_sub = ?1 RETURNING id, suspended')
    .bind(sub, email, name).first<{ id: string; suspended: number }>();
  const user = known ?? await db.prepare(
    `INSERT INTO users (id, google_sub, email, name, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(email) DO UPDATE SET name = excluded.name, google_sub = COALESCE(excluded.google_sub, users.google_sub)
     RETURNING id, suspended`,
  ).bind(crypto.randomUUID(), sub, email, name, Date.now()).first<{ id: string; suspended: number }>();
  if (!user) throw new Error('Sign-in upsert returned no row.');
  return { id: user.id, suspended: user.suspended === 1 };
}
