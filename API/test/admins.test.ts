import { env } from 'cloudflare:workers';
import { expect, it } from 'vitest';
import { isAdminEmail } from '../src/session';

it.each([
  [undefined, 'a@up.edu.ph', false],
  ['', '', false],
  [' A@up.edu.ph , b@up.edu.ph', 'a@UP.edu.ph', true],
  ['aa@up.edu.ph', 'a@up.edu.ph', false],
])('with ADMIN_EMAILS %j, %j is admin: %s', (setting, email, expected) => {
  expect(isAdminEmail({ ...env, ADMIN_EMAILS: setting }, email)).toBe(expected);
});
