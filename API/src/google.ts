import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose';
import { EMAIL_DOMAIN } from '../../SHARED/rules';
import { campusEmail, wrongDomain, type Profile } from './accounts';
import { ApiError } from './http';

/** Google publishes its signing keys here. Fetched lazily and cached by jose across requests. */
const GOOGLE_KEYS = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

/** Checks a Google ID token and returns the verified UP account. Never trust the email before this. */
export async function verifyGoogleCredential(
  credential: string,
  clientId: string,
  keys: JWTVerifyGetKey = GOOGLE_KEYS,
): Promise<Profile> {
  const invalid = () => new ApiError(401, 'INVALID_CREDENTIAL', 'Google sign-in failed. Please try again.');
  if (!clientId) throw invalid();

  let payload;
  try {
    ({ payload } = await jwtVerify(credential, keys, {
      issuer: ['https://accounts.google.com', 'accounts.google.com'],
      audience: clientId,
      algorithms: ['RS256'],
      requiredClaims: ['sub', 'exp'],
    }));
  } catch {
    throw invalid();
  }

  const { sub, email, name, email_verified: emailVerified, hd } = payload;
  if (typeof sub !== 'string' || typeof email !== 'string' || emailVerified !== true) throw invalid();
  if (hd !== EMAIL_DOMAIN) throw wrongDomain();
  return { sub, email: campusEmail(email), name: typeof name === 'string' ? name : null };
}
