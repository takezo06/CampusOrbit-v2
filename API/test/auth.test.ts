import { env, exports } from 'cloudflare:workers';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose';
import { describe, expect, it } from 'vitest';
import { saveUser } from '../src/accounts';
import { verifyGoogleCredential } from '../src/google';
import { SESSION_COOKIE, createSession } from '../src/session';
import { addSighting, asAdmin, call, get } from './helpers';

const ISSUER = 'https://accounts.google.com';
const CLIENT_ID = 'test-client-id';

/** A Google-style ID token signed by the given key, with every claim overridable. */
async function googleToken(
  privateKey: CryptoKey,
  claims: Record<string, unknown> = {},
  options: { aud?: string; iss?: string; exp?: number } = {},
): Promise<string> {
  const base: Record<string, unknown> = {
    email: 'sam@up.edu.ph',
    email_verified: true,
    hd: 'up.edu.ph',
    name: 'Sam Student',
    ...claims,
  };
  return new SignJWT(base)
    .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
    .setSubject('google-sub-123')
    .setIssuer(options.iss ?? ISSUER)
    .setAudience(options.aud ?? CLIENT_ID)
    .setIssuedAt()
    .setExpirationTime(options.exp ?? Math.floor(Date.now() / 1000) + 3600)
    .sign(privateKey);
}

async function keyPair() {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk: JWK = { ...(await exportJWK(publicKey)), kid: 'test-key', alg: 'RS256', use: 'sig' };
  return { privateKey, keys: createLocalJWKSet({ keys: [jwk] }) };
}

describe('verifyGoogleCredential', () => {
  it('accepts a verified @up.edu.ph account and lower-cases the email', async () => {
    const { privateKey, keys } = await keyPair();
    const token = await googleToken(privateKey, { email: 'Sam@UP.edu.ph' });
    const profile = await verifyGoogleCredential(token, CLIENT_ID, keys);
    expect(profile).toEqual({ sub: 'google-sub-123', email: 'sam@up.edu.ph', name: 'Sam Student' });
  });

  it('refuses a token made for another app', async () => {
    const { privateKey, keys } = await keyPair();
    const token = await googleToken(privateKey, {}, { aud: 'someone-else' });
    await expect(verifyGoogleCredential(token, CLIENT_ID, keys)).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIAL' });
  });

  it('refuses an expired token', async () => {
    const { privateKey, keys } = await keyPair();
    const token = await googleToken(privateKey, {}, { exp: Math.floor(Date.now() / 1000) - 60 });
    await expect(verifyGoogleCredential(token, CLIENT_ID, keys)).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIAL' });
  });

  it('refuses a token from another issuer', async () => {
    const { privateKey, keys } = await keyPair();
    const token = await googleToken(privateKey, {}, { iss: 'https://evil.example' });
    await expect(verifyGoogleCredential(token, CLIENT_ID, keys)).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIAL' });
  });

  it('refuses an address Google has not verified', async () => {
    const { privateKey, keys } = await keyPair();
    const token = await googleToken(privateKey, { email_verified: false });
    await expect(verifyGoogleCredential(token, CLIENT_ID, keys)).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIAL' });
  });

  it('refuses a personal Gmail account, which has no hd claim', async () => {
    const { privateKey, keys } = await keyPair();
    const token = await googleToken(privateKey, { email: 'sam@gmail.com', hd: undefined });
    await expect(verifyGoogleCredential(token, CLIENT_ID, keys)).rejects.toMatchObject({
      status: 403,
      code: 'WRONG_DOMAIN',
      message: 'Please use your @up.edu.ph account.',
    });
  });

  it('refuses a look-alike domain even when hd says up.edu.ph', async () => {
    const { privateKey, keys } = await keyPair();
    const token = await googleToken(privateKey, { email: 'x@notup.edu.ph' });
    await expect(verifyGoogleCredential(token, CLIENT_ID, keys)).rejects.toMatchObject({ status: 403, code: 'WRONG_DOMAIN' });
  });

  it('refuses a token signed by a different key', async () => {
    const trusted = await keyPair();
    const attacker = await keyPair();
    const token = await googleToken(attacker.privateKey);
    await expect(verifyGoogleCredential(token, CLIENT_ID, trusted.keys)).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIAL' });
  });

  it('refuses everything when no client id is configured', async () => {
    const { privateKey, keys } = await keyPair();
    const token = await googleToken(privateKey, {}, { aud: '' });
    await expect(verifyGoogleCredential(token, '', keys)).rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIAL' });
  });
});

/** Pulls "orbit_session=..." out of a Set-Cookie header, or null when none was set. */
function sessionCookie(res: Response): string | null {
  const header = res.headers.get('Set-Cookie');
  return header ? header.split(';')[0]! : null;
}

describe('GET /api/config', () => {
  it('says dev login is on for localhost, where DEV_LOGIN is true', async () => {
    const res = await call('/api/config');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ googleClientId: 'test-client-id', devLogin: true });
  });
});

describe('POST /api/auth/dev', () => {
  it('signs in an admin with an HttpOnly cookie that unlocks admin routes', async () => {
    const res = await call('/api/auth/dev', { method: 'POST', body: { email: 'admin@up.edu.ph' } });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(res.headers.get('Set-Cookie')).toMatch(/HttpOnly/i);

    const admin = await call('/api/admin/vehicles', { cookie: sessionCookie(res)! });
    expect(admin.status).toBe(200);
  });

  it('stores only a SHA-256 hash of the session token', async () => {
    const res = await call('/api/auth/dev', { method: 'POST', body: { email: 'sam@up.edu.ph' } });
    const token = sessionCookie(res)!.split('=')[1];
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
    expect(await env.DB.prepare('SELECT token_hash FROM sessions').first('token_hash')).toBe(Buffer.from(digest).toString('hex'));
  });

  it('refuses a session that has expired', async () => {
    const cookie = sessionCookie(await call('/api/auth/dev', { method: 'POST', body: { email: 'admin@up.edu.ph' } }))!;
    await env.DB.prepare('UPDATE sessions SET expires_at = ?').bind(Date.now() - 1).run();
    expect((await call('/api/admin/vehicles', { cookie })).status).toBe(401);
  });

  it('refuses other domains', async () => {
    const res = await call('/api/auth/dev', { method: 'POST', body: { email: 'someone@gmail.com' } });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ error: { code: 'WRONG_DOMAIN', message: 'Please use your @up.edu.ph account.' } });
  });

  it('refuses a look-alike domain', async () => {
    const res = await call('/api/auth/dev', { method: 'POST', body: { email: 'x@notup.edu.ph' } });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: { code: 'WRONG_DOMAIN' } });
  });

  it('is a 404 on any hostname other than localhost', async () => {
    const origin = 'https://campusorbit.example';
    const res = await exports.default.fetch(
      new Request(`${origin}/api/auth/dev`, {
        method: 'POST',
        headers: { Origin: origin, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'student@up.edu.ph' }),
      }),
    );
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: { code: 'NOT_FOUND', message: 'Not found.' } });
    expect(sessionCookie(res)).toBeNull();
  });

  it('makes one user when the same address signs in twice', async () => {
    await call('/api/auth/dev', { method: 'POST', body: { email: 'twice@up.edu.ph' } });
    await call('/api/auth/dev', { method: 'POST', body: { email: 'TWICE@up.edu.ph' } });
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM users WHERE email = 'twice@up.edu.ph'").first('n')).toBe(1);
  });

  it('refuses a suspended user and creates no session', async () => {
    await env.DB.prepare("INSERT INTO users (id, email, name, suspended, created_at) VALUES ('frozen', 'frozen@up.edu.ph', 'Frozen', 1, 0)").run();
    const res = await call('/api/auth/dev', { method: 'POST', body: { email: 'frozen@up.edu.ph' } });
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({
      error: { code: 'SUSPENDED', message: 'This account is suspended. Please contact an admin.' },
    });
    expect(sessionCookie(res)).toBeNull();
    expect(await env.DB.prepare("SELECT COUNT(*) AS n FROM sessions WHERE user_id = 'frozen'").first('n')).toBe(0);
  });
});

describe('POST /api/auth/google', () => {
  it('refuses a credential that is not a token', async () => {
    const res = await call('/api/auth/google', { method: 'POST', body: { credential: 'not-a-token' } });
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: { code: 'INVALID_CREDENTIAL' } });
  });

  it('requires a credential', async () => {
    const res = await call('/api/auth/google', { method: 'POST', body: { credential: '' } });
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ error: { code: 'VALIDATION' } });
  });
});

describe('POST /api/auth/sign-out', () => {
  it('ends the session on the server, so the old cookie stops working', async () => {
    const admin = await asAdmin();
    expect((await call('/api/admin/vehicles', { cookie: admin.cookie })).status).toBe(200);

    const res = await call('/api/auth/sign-out', { method: 'POST', cookie: admin.cookie });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });

    const after = await call('/api/admin/vehicles', { cookie: admin.cookie });
    expect(after.status).toBe(401);
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?').bind(admin.id).first('n')).toBe(0);
  });

  it('works for guests too', async () => {
    const res = await call('/api/auth/sign-out', { method: 'POST' });
    expect(res.status).toBe(200);
  });
});

describe('saveUser', () => {
  it('keeps the same account when Google reports a new email address', async () => {
    const before = await saveUser(env.DB, { sub: 'g-1', email: 'old@up.edu.ph', name: 'Sam' });
    const after = await saveUser(env.DB, { sub: 'g-1', email: 'new@up.edu.ph', name: 'Sam R' });
    expect(after.id).toBe(before.id);
    expect(await env.DB.prepare('SELECT email, name FROM users').all()).toMatchObject({
      results: [{ email: 'new@up.edu.ph', name: 'Sam R' }],
    });
  });

  it('uses the part of the email before @ when there is no name', async () => {
    await saveUser(env.DB, { sub: 'g-3', email: 'sam@up.edu.ph', name: ' ' });
    expect(await env.DB.prepare('SELECT name FROM users').first('name')).toBe('sam');
  });

  it('links a Google account to a user who already exists with that email', async () => {
    const before = await saveUser(env.DB, { sub: null, email: 'sam@up.edu.ph', name: 'sam' });
    const after = await saveUser(env.DB, { sub: 'g-2', email: 'sam@up.edu.ph', name: 'Sam' });
    expect(after.id).toBe(before.id);
  });

  it('gives a reused address a new account, and signs the previous owner out', async () => {
    const first = await saveUser(env.DB, { sub: 'g-old', email: 'sam@up.edu.ph', name: 'Sam Old' });
    await addSighting({ userId: first.id });
    const cookie = `${SESSION_COOKIE}=${await createSession(env.DB, first.id)}`;

    const second = await saveUser(env.DB, { sub: 'g-new', email: 'sam@up.edu.ph', name: 'Sam New' });
    expect(second.id).not.toBe(first.id);
    expect(await get('/api/me', cookie)).toEqual({ user: null });
    expect(await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind('sam@up.edu.ph').first('id')).toBe(second.id);

    // The previous owner finds their account again under their new address.
    const back = await saveUser(env.DB, { sub: 'g-old', email: 'sam.old@up.edu.ph', name: 'Sam Old' });
    expect(back.id).toBe(first.id);
  });

  it('lets a student move to an address that someone else used before', async () => {
    const mover = await saveUser(env.DB, { sub: 'g-1', email: 'ana@up.edu.ph', name: 'Ana' });
    await saveUser(env.DB, { sub: 'g-2', email: 'ana.reyes@up.edu.ph', name: 'Another Ana' });
    const moved = await saveUser(env.DB, { sub: 'g-1', email: 'ana.reyes@up.edu.ph', name: 'Ana' });
    expect(moved.id).toBe(mover.id);
  });
});
