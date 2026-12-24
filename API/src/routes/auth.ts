import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { campusEmail, saveUser, type Profile } from '../accounts';
import { verifyGoogleCredential } from '../google';
import { ApiError, notFound, readBody, type AppEnv } from '../http';
import { endSession, startSession } from '../session';

/** Dev login needs both the setting and a local hostname, so a misconfigured deploy cannot expose it. */
function isDevLoginAllowed(c: Context<AppEnv>): boolean {
  // Widened to string: the generated Env types this var as the literal "false".
  const setting: string = c.env.DEV_LOGIN;
  const host = new URL(c.req.url).hostname;
  return setting === 'true' && (host === 'localhost' || host === '127.0.0.1');
}

/** Starts a session. Suspended users get none. */
async function signIn(c: Context<AppEnv>, profile: Profile): Promise<Response> {
  const user = await saveUser(c.env.DB, profile);
  if (user.suspended) {
    throw new ApiError(403, 'SUSPENDED', 'This account is suspended. Please contact an admin.');
  }
  await startSession(c, user.id);
  return c.json({ ok: true });
}

export const auth = new Hono<AppEnv>();

auth.get('/config', (c) => c.json({ googleClientId: c.env.GOOGLE_CLIENT_ID, devLogin: isDevLoginAllowed(c) }));

auth.post('/auth/google', async (c) => {
  const { credential } = await readBody(c, z.object({ credential: z.string().min(1).max(4096) }));
  return signIn(c, await verifyGoogleCredential(credential, c.env.GOOGLE_CLIENT_ID));
});

auth.post('/auth/dev', async (c) => {
  if (!isDevLoginAllowed(c)) throw notFound();
  const { email } = await readBody(c, z.object({ email: z.string().max(254) }));
  return signIn(c, { sub: null, email: campusEmail(email), name: null });
});

auth.post('/auth/sign-out', async (c) => {
  await endSession(c);
  return c.json({ ok: true });
});
