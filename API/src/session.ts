import type { Context } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import { ApiError, type AppEnv, type User } from './http';

const COOKIE = 'orbit_session';
/** Roughly one semester, so losing signal never signs a student out. */
export const SESSION_DAYS = 180;

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Admins are listed in ADMIN_EMAILS, so removing an address takes effect immediately. */
export function isAdminEmail(env: Env, email: string): boolean {
  const admins = (env.ADMIN_EMAILS ?? '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean);
  return admins.includes(email.toLowerCase());
}

/** Only the token's hash is stored, so a leaked database cannot be used to sign in. */
export async function startSession(c: Context<AppEnv>, userId: string): Promise<void> {
  const token = crypto.randomUUID() + crypto.randomUUID();
  const now = Date.now();
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  await c.env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .bind(await sha256(token), userId, now, now + maxAge * 1000)
    .run();
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    secure: new URL(c.req.url).protocol === 'https:',
    sameSite: 'Lax',
    path: '/',
    maxAge,
  });
}

export async function endSession(c: Context<AppEnv>): Promise<void> {
  const token = getCookie(c, COOKIE);
  if (token) await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
  deleteCookie(c, COOKIE, { path: '/' });
}

/** Sets c.var.user from the session cookie, or null for guests. */
export const loadUser = createMiddleware<AppEnv>(async (c, next) => {
  const token = getCookie(c, COOKIE);
  let user: User | null = null;
  if (token) {
    const row = await c.env.DB.prepare(
      `SELECT u.id, u.email, u.name FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ? AND u.suspended = 0`,
    ).bind(await sha256(token), Date.now()).first<{ id: string; email: string; name: string }>();
    if (row) user = { ...row, isAdmin: isAdminEmail(c.env, row.email) };
  }
  c.set('user', user);
  await next();
});

export function requireUser(c: Context<AppEnv>): User {
  if (!c.var.user) throw new ApiError(401, 'SIGN_IN_REQUIRED', 'Please sign in first.');
  return c.var.user;
}

export const adminOnly = createMiddleware<AppEnv>(async (c, next) => {
  if (!requireUser(c).isAdmin) throw new ApiError(403, 'ADMIN_ONLY', 'Only admins can do this.');
  await next();
});

/** Stops other websites from making signed-in requests. Browsers always send Origin on writes. */
export const sameOriginWrites = createMiddleware<AppEnv>(async (c, next) => {
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') {
    const origin = c.req.header('Origin');
    if (!origin || !URL.canParse(origin) || new URL(origin).host !== new URL(c.req.url).host) {
      throw new ApiError(403, 'BAD_ORIGIN', 'This request came from another website.');
    }
  }
  await next();
});
