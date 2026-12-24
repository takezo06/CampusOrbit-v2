import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { verifyGoogleCredential, wrongDomainError } from '../google';
import { ApiError, readBody, type AppEnv } from '../http';
import { endSession, startSession } from '../session';

/** Dev login needs both the setting and a local hostname, so a misconfigured deploy cannot expose it. */
function isDevLoginAllowed(c: Context<AppEnv>): boolean {
  // Widened to string: the generated Env types this var as the literal "false".
  const setting: string = c.env.DEV_LOGIN;
  const host = new URL(c.req.url).hostname;
  return setting === 'true' && (host === 'localhost' || host === '127.0.0.1');
}

type Profile = { sub: string | null; email: string; name: string };

/** Creates the user on first sign-in, and keeps their name and email up to date after that. */
export async function saveUser(db: D1Database, { sub, email, name }: Profile): Promise<{ id: string; suspended: number }> {
  // Google's sub never changes but an email can, so someone with a new address keeps their account.
  const known = await db.prepare('UPDATE users SET email = ?2, name = ?3 WHERE google_sub = ?1 RETURNING id, suspended')
    .bind(sub, email, name).first<{ id: string; suspended: number }>();
  if (known) return known;

  const row = await db.prepare(
    `INSERT INTO users (id, google_sub, email, name, created_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(email) DO UPDATE SET name = excluded.name, google_sub = COALESCE(excluded.google_sub, users.google_sub)
     RETURNING id, suspended`,
  ).bind(crypto.randomUUID(), sub, email, name, Date.now()).first<{ id: string; suspended: number }>();
  if (!row) throw new Error('Sign-in upsert returned no row.');
  return row;
}

/** Starts a session. Suspended users get none. */
async function signIn(c: Context<AppEnv>, profile: Profile): Promise<Response> {
  const user = await saveUser(c.env.DB, profile);
  if (user.suspended === 1) {
    throw new ApiError(403, 'SUSPENDED', 'This account is suspended. Please contact an admin.');
  }
  await startSession(c, user.id);
  return c.json({ ok: true });
}

export const auth = new Hono<AppEnv>();

auth.get('/config', (c) => c.json({ googleClientId: c.env.GOOGLE_CLIENT_ID, devLogin: isDevLoginAllowed(c) }));

auth.post('/auth/google', async (c) => {
  const { credential } = await readBody(c, z.object({ credential: z.string().min(1).max(4096) }));
  const profile = await verifyGoogleCredential(credential, c.env);
  return signIn(c, profile);
});

auth.post('/auth/dev', async (c) => {
  if (!isDevLoginAllowed(c)) throw new ApiError(404, 'NOT_FOUND', 'Not found.');
  const { email: raw } = await readBody(c, z.object({ email: z.string().max(254) }));
  const email = raw.toLowerCase();
  const domainOk = z.email().safeParse(email).success && email.endsWith(`@${c.env.ALLOWED_EMAIL_DOMAIN}`);
  if (!domainOk) throw wrongDomainError(c.env);
  return signIn(c, { sub: null, email, name: email.slice(0, email.indexOf('@')) });
});

auth.post('/auth/sign-out', async (c) => {
  await endSession(c);
  return c.json({ ok: true });
});
