import type { Context } from 'hono';
import type { z } from 'zod';

export type User = { id: string; email: string; name: string; isAdmin: boolean };
export type AppEnv = { Bindings: Env; Variables: { user: User | null } };

/** The website checks for COOLDOWN in reports/outbox.js, so renaming it needs a change there too. */
export type ErrorCode =
  | 'VALIDATION' | 'BAD_ORIGIN' | 'NOT_FOUND' | 'SERVER_ERROR'
  | 'SIGN_IN_REQUIRED' | 'INVALID_CREDENTIAL' | 'WRONG_DOMAIN' | 'SUSPENDED' | 'ADMIN_ONLY'
  | 'COOLDOWN' | 'TOO_MANY_LATE' | 'TOO_OLD' | 'IN_FUTURE' | 'UNKNOWN_VEHICLE' | 'UNKNOWN_STOP' | 'ID_TAKEN' | 'OTHER_ACCOUNT'
  | 'OWN_SIGHTING' | 'ALREADY_EXISTS' | 'CANNOT_SUSPEND_ADMIN';

type ErrorStatus = 400 | 401 | 403 | 404 | 409 | 422 | 500;

/** Throw this from any route. The app's error handler turns it into { error: { code, message } }. */
export class ApiError extends Error {
  constructor(readonly status: ErrorStatus, readonly code: ErrorCode, message: string) {
    super(message);
  }
}

export const notFound = () => new ApiError(404, 'NOT_FOUND', 'Not found.');

export const errorResponse = (c: Context, { status, code, message }: ApiError) => c.json({ error: { code, message } }, status);

/** Reads and validates a JSON body, or throws 422 VALIDATION naming the first bad field. */
export async function readBody<S extends z.ZodType>(c: Context, schema: S): Promise<z.infer<S>> {
  const body: unknown = await c.req.json().catch(() => {
    throw new ApiError(400, 'VALIDATION', 'The request body must be JSON.');
  });
  const result = schema.safeParse(body);
  if (result.success) return result.data;
  const issue = result.error.issues[0]!;
  throw new ApiError(422, 'VALIDATION', `${issue.path.join('.') || 'body'}: ${issue.message}`);
}

/** Reads a positive whole-number :id from the path, or throws 404. */
export function readId(c: Context): number {
  const id = Number(c.req.param('id'));
  if (!Number.isSafeInteger(id) || id < 1) throw notFound();
  return id;
}
