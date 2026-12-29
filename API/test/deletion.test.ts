import { env } from 'cloudflare:workers';
import { expect, it } from 'vitest';
import { saveUser } from '../src/accounts';
import { addConfirmation, addSighting, asAdmin, call, get, signedIn } from './helpers';

const DAY = 86_400_000;

it('erases who the student was, and signs them out everywhere', async () => {
  const sam = await signedIn('sam@up.edu.ph', 'Sam Student');
  await env.DB.prepare("UPDATE users SET google_sub = 'sub-1' WHERE id = ?").bind(sam.id).run();
  const res = await call('/api/me', { method: 'DELETE', cookie: sam.cookie });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ ok: true });
  expect(res.headers.get('Set-Cookie')).toMatch(/orbit_session=;.*Max-Age=0/);

  const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(sam.id).first();
  expect(row).toMatchObject({ google_sub: null, name: 'Deleted student', email: `${sam.id}@deleted.invalid` });
  expect(await get('/api/me', sam.cookie)).toEqual({ user: null });
  expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM sessions').first('n')).toBe(0);
});

it('keeps the sightings for everyone else, without the notes', async () => {
  const sam = await signedIn('sam@up.edu.ph');
  const ben = await signedIn('ben@up.edu.ph', 'Ben Other');
  const own = await addSighting({ userId: sam.id, note: 'Ask Sam' });
  const others = await addSighting({ userId: ben.id, note: 'Full' });
  await addConfirmation({ sightingId: others, userId: sam.id });
  await call('/api/me', { method: 'DELETE', cookie: sam.cookie });
  expect(await env.DB.prepare('SELECT note FROM sightings WHERE id = ?').bind(own).first('note')).toBe('');
  expect(await env.DB.prepare('SELECT note FROM sightings WHERE id = ?').bind(others).first('note')).toBe('Full');
  expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM confirmations').first('n')).toBe(1);
});

it('leaves the leaderboard and the list of users', async () => {
  const sam = await signedIn('sam@up.edu.ph');
  const admin = await asAdmin();
  await addSighting({ userId: sam.id, seenAt: Date.now() - 2 * DAY });
  await call('/api/me', { method: 'DELETE', cookie: sam.cookie });
  expect(await get('/api/leaderboard', admin.cookie)).toEqual({ leaders: [] });
  const { users } = await get<{ users: Array<{ id: string }> }>('/api/admin/users', admin.cookie);
  expect(users.map(({ id }) => id)).toEqual([admin.id]);
});

it('gives a student who comes back a new account', async () => {
  const profile = { sub: 'sub-1', email: 'sam@up.edu.ph', name: 'Sam Student' };
  const first = await saveUser(env.DB, profile);
  const { cookie } = await signedIn('other@up.edu.ph');
  await env.DB.prepare('UPDATE sessions SET user_id = ?').bind(first.id).run();
  await call('/api/me', { method: 'DELETE', cookie });
  const again = await saveUser(env.DB, profile);
  expect(again.id).not.toBe(first.id);
  expect(again.suspended).toBe(false);
});

it('refuses guests', async () => {
  expect((await call('/api/me', { method: 'DELETE' })).status).toBe(401);
});
