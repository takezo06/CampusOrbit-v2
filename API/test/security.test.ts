import { env } from 'cloudflare:workers';
import { expect, it } from 'vitest';
import { call } from './helpers';

it('rejects writes from another website', async () => {
  const res = await call('/api/anything', { method: 'POST', body: {}, origin: 'https://evil.example' });
  expect(res.status).toBe(403);
  expect(await res.json()).toMatchObject({ error: { code: 'BAD_ORIGIN' } });
});

it('returns JSON errors for unknown API paths', async () => {
  const res = await call('/api/nope');
  expect(res.status).toBe(404);
  expect(res.headers.get('Cache-Control')).toBe('no-store');
});

it('starts with no users', async () => {
  expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first('n')).toBe(0);
});
