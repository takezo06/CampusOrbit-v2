import { z } from 'zod';
import { EMAIL_DOMAIN } from '../../SHARED/rules';
import { ApiError } from './http';

/** The email in lower case, or 403 WRONG_DOMAIN when it is not a UP address. */
export function campusEmail(raw: string): string {
  const email = raw.toLowerCase();
  if (!z.email().safeParse(email).success || !email.endsWith(`@${EMAIL_DOMAIN}`)) throw wrongDomain();
  return email;
}

export const wrongDomain = () => new ApiError(403, 'WRONG_DOMAIN', `Please use your @${EMAIL_DOMAIN} account.`);

export type Profile = { sub: string | null; email: string; name: string | null };

/** Creates the user on first sign-in, and keeps their name and email up to date after that. */
export async function saveUser(db: D1Database, profile: Profile): Promise<{ id: string; suspended: boolean }> {
  const { sub, email } = profile;
  const name = profile.name?.trim() || email.slice(0, email.indexOf('@'));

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
