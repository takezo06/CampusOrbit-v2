import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { ApiError } from './http';

export type GoogleProfile = { sub: string; email: string; name: string };

/** Google publishes its signing keys here. Fetched lazily and cached by jose across requests. */
const GOOGLE_KEYS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

/** The two settings this file reads. Typed structurally so tests can pass a changed copy of the env. */
type GoogleSettings = { GOOGLE_CLIENT_ID: string; ALLOWED_EMAIL_DOMAIN: string };

export function wrongDomainError(env: Pick<GoogleSettings, 'ALLOWED_EMAIL_DOMAIN'>): ApiError {
  return new ApiError(403, 'WRONG_DOMAIN', `Please use your @${env.ALLOWED_EMAIL_DOMAIN} account.`);
}

/** Checks a Google ID token and returns the verified UP account. Never trust the email before this. */
export async function verifyGoogleCredential(
  credential: string,
  env: GoogleSettings,
  keys: JWTVerifyGetKey = GOOGLE_KEYS,
): Promise<GoogleProfile> {
  const invalid = () => new ApiError(401, 'INVALID_CREDENTIAL', 'Google sign-in failed. Please try again.');
  if (!env.GOOGLE_CLIENT_ID) throw invalid();

  let payload;
  try {
    ({ payload } = await jwtVerify(credential, keys, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: env.GOOGLE_CLIENT_ID,
      algorithms: ['RS256'],
      requiredClaims: ['sub', 'exp'],
    }));
  } catch {
    throw invalid();
  }

  const { sub, email, name, email_verified: emailVerified, hd } = payload;
  if (typeof sub !== 'string' || typeof email !== 'string' || emailVerified !== true) throw invalid();

  const lowerEmail = email.toLowerCase();
  if (hd !== env.ALLOWED_EMAIL_DOMAIN || !lowerEmail.endsWith(`@${env.ALLOWED_EMAIL_DOMAIN}`)) {
    throw wrongDomainError(env);
  }

  return {
    sub,
    email: lowerEmail,
    name: typeof name === 'string' && name.trim() ? name.trim() : lowerEmail.slice(0, lowerEmail.indexOf('@')),
  };
}
