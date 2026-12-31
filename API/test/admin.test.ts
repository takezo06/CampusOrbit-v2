import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { addSighting, asAdmin, call, get, signedIn } from './helpers';

const ADMIN_ROUTES: Array<[method: string, path: string, body?: unknown]> = [
  ['GET', '/api/admin/vehicles'],
  ['POST', '/api/admin/vehicles', { plateNumber: 'NEW1', bodyNumber: '9', type: 'ikot' }],
  ['PATCH', '/api/admin/vehicles/1', { bodyNumber: '9' }],
  ['GET', '/api/admin/stops'],
  ['POST', '/api/admin/stops', { name: 'Gate', sortOrder: 9 }],
  ['PATCH', '/api/admin/stops/1', { name: 'Gate' }],
  ['GET', '/api/admin/sightings'],
  ['PATCH', '/api/admin/sightings/abc', { hidden: true }],
  ['GET', '/api/admin/users'],
  ['PATCH', '/api/admin/users/abc', { suspended: true }],
  ['GET', '/api/admin/drivers'],
  ['POST', '/api/admin/drivers', { vehicleId: 1, nickname: 'Mang Boy' }],
  ['PATCH', '/api/admin/drivers/1', { nickname: 'Mang Boy' }],
  ['DELETE', '/api/admin/drivers/1'],
  ['GET', '/api/admin/reviews'],
  ['PATCH', '/api/admin/reviews/abc', { hidden: true }],
  ['GET', '/api/admin/fares'],
  ['PATCH', '/api/admin/fares/regular', { pesos: 12 }],
  ['PATCH', '/api/admin/fares/special', { stopIds: [1, 2], pesos: 12 }],
];

describe('admin routes refuse non-admins', () => {
  it.each(ADMIN_ROUTES)('%s %s: guest gets 401', async (method, path, body) => {
    const res = await call(path, { method, body });
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: { code: 'SIGN_IN_REQUIRED' } });
  });

  it.each(ADMIN_ROUTES)('%s %s: student gets 403', async (method, path, body) => {
    const student = await signedIn();
    const res = await call(path, { method, body, cookie: student.cookie });
    expect(res.status).toBe(403);
    expect(await res.json()).toMatchObject({ error: { code: 'ADMIN_ONLY' } });
  });
});

describe('vehicles', () => {
  it('creates a vehicle with a normalised plate and active by default', async () => {
    const admin = await asAdmin();
    const res = await call('/api/admin/vehicles', {
      method: 'POST', cookie: admin.cookie, body: { plateNumber: ' vfk 309 ', bodyNumber: '07', type: 'ikot' },
    });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ id: expect.any(Number), plateNumber: 'VFK309', bodyNumber: '07', type: 'ikot', isActive: true });
  });

  it('refuses a duplicate plate with ALREADY_EXISTS', async () => {
    const admin = await asAdmin();
    const res = await call('/api/admin/vehicles', {
      method: 'POST', cookie: admin.cookie, body: { plateNumber: 'vfk307', bodyNumber: '50', type: 'ikot' },
    });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: { code: 'ALREADY_EXISTS' } });
  });

  it('refuses an unknown type and a plate that is too short', async () => {
    const admin = await asAdmin();
    const badType = await call('/api/admin/vehicles', {
      method: 'POST', cookie: admin.cookie, body: { plateNumber: 'ABC123', bodyNumber: '1', type: 'bus' },
    });
    expect(badType.status).toBe(422);
    const shortPlate = await call('/api/admin/vehicles', {
      method: 'POST', cookie: admin.cookie, body: { plateNumber: ' A ', bodyNumber: '1', type: 'ikot' },
    });
    expect(shortPlate.status).toBe(422);
    expect(await shortPlate.json()).toMatchObject({ error: { code: 'VALIDATION' } });
  });

  it('edits a vehicle', async () => {
    const admin = await asAdmin();
    const res = await call('/api/admin/vehicles/1', { method: 'PATCH', cookie: admin.cookie, body: { bodyNumber: '11' } });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id: 1, bodyNumber: '11', plateNumber: 'VFK307', isActive: true });
  });

  it('keeps a switched-off vehicle off when only its plate changes', async () => {
    const admin = await asAdmin();
    const res = await call('/api/admin/vehicles/3', { method: 'PATCH', cookie: admin.cookie, body: { plateNumber: 'abx 999' } });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ plateNumber: 'ABX999', isActive: false });
  });

  it('switches a vehicle off and on', async () => {
    const admin = await asAdmin();
    const off = await call('/api/admin/vehicles/1', { method: 'PATCH', cookie: admin.cookie, body: { isActive: false } });
    expect(await off.json()).toMatchObject({ isActive: false });
    const on = await call('/api/admin/vehicles/1', { method: 'PATCH', cookie: admin.cookie, body: { isActive: true } });
    expect(await on.json()).toMatchObject({ isActive: true });
  });

  it('refuses a plate change that clashes with another vehicle', async () => {
    const admin = await asAdmin();
    const res = await call('/api/admin/vehicles/2', { method: 'PATCH', cookie: admin.cookie, body: { plateNumber: 'VFK307' } });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: { code: 'ALREADY_EXISTS' } });
  });

  it('answers 404 for an unknown vehicle, and refuses an empty edit', async () => {
    const admin = await asAdmin();
    const missing = await call('/api/admin/vehicles/999', { method: 'PATCH', cookie: admin.cookie, body: { bodyNumber: '1' } });
    expect(missing.status).toBe(404);
    const empty = await call('/api/admin/vehicles/1', { method: 'PATCH', cookie: admin.cookie, body: {} });
    expect(empty.status).toBe(422);
  });

  it('lists vehicles grouped by type and body number', async () => {
    const admin = await asAdmin();
    const res = await call('/api/admin/vehicles', { cookie: admin.cookie });
    const { vehicles } = (await res.json()) as { vehicles: Array<{ type: string; bodyNumber: string }> };
    expect(vehicles.map((v) => `${v.type}:${v.bodyNumber}`)).toEqual(['ikot:01', 'ikot:02', 'toda:T1', 'toda:T2']);
  });
});

describe('stops', () => {
  it('creates a stop with trimmed name and null coordinates by default', async () => {
    const admin = await asAdmin();
    const res = await call('/api/admin/stops', { method: 'POST', cookie: admin.cookie, body: { name: '  Gate  ', sortOrder: 9 } });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({
      id: expect.any(Number), name: 'Gate', description: '', lat: null, lng: null, sortOrder: 9, isActive: true,
    });
  });

  it('creates a stop with coordinates and a description', async () => {
    const admin = await asAdmin();
    const res = await call('/api/admin/stops', {
      method: 'POST', cookie: admin.cookie,
      body: { name: 'Gym', description: ' The gym ', lat: 8.16, lng: 124.24, sortOrder: 10 },
    });
    expect(await res.json()).toMatchObject({ name: 'Gym', description: 'The gym', lat: 8.16, lng: 124.24 });
  });

  it('refuses a duplicate name with ALREADY_EXISTS', async () => {
    const admin = await asAdmin();
    const res = await call('/api/admin/stops', { method: 'POST', cookie: admin.cookie, body: { name: 'CSM', sortOrder: 1 } });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: { code: 'ALREADY_EXISTS' } });
  });

  it('refuses half a coordinate on create and on edit', async () => {
    const admin = await asAdmin();
    const create = await call('/api/admin/stops', {
      method: 'POST', cookie: admin.cookie, body: { name: 'Half', lat: 8.1, sortOrder: 9 },
    });
    expect(create.status).toBe(422);
    const edit = await call('/api/admin/stops/1', { method: 'PATCH', cookie: admin.cookie, body: { lat: 8.1 } });
    expect(edit.status).toBe(422);
    expect(await edit.json()).toMatchObject({ error: { code: 'VALIDATION' } });
  });

  it('refuses latitude or longitude out of range', async () => {
    const admin = await asAdmin();
    const res = await call('/api/admin/stops', {
      method: 'POST', cookie: admin.cookie, body: { name: 'Far', lat: 91, lng: 124, sortOrder: 9 },
    });
    expect(res.status).toBe(422);
  });

  it('clears coordinates when both are sent as null', async () => {
    const admin = await asAdmin();
    const res = await call('/api/admin/stops/1', { method: 'PATCH', cookie: admin.cookie, body: { lat: null, lng: null } });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ lat: null, lng: null });
  });

  it('edits a stop, and answers 404 for an unknown one', async () => {
    const admin = await asAdmin();
    const edit = await call('/api/admin/stops/2', { method: 'PATCH', cookie: admin.cookie, body: { sortOrder: 5, isActive: false } });
    expect(await edit.json()).toMatchObject({ id: 2, name: 'CSM', sortOrder: 5, isActive: false });
    const missing = await call('/api/admin/stops/999', { method: 'PATCH', cookie: admin.cookie, body: { name: 'X' } });
    expect(missing.status).toBe(404);
  });

  it('lists stops in sort order', async () => {
    const admin = await asAdmin();
    const { stops } = await get<{ stops: Array<{ name: string }> }>('/api/admin/stops', admin.cookie);
    expect(stops.map((s) => s.name)[0]).toBe('Sports Complex');
    expect(stops).toHaveLength(8);
  });
});

describe('sightings', () => {
  it('hides and shows a sighting', async () => {
    const admin = await asAdmin();
    const student = await signedIn();
    const id = await addSighting({ userId: student.id });

    const hide = await call(`/api/admin/sightings/${id}`, { method: 'PATCH', cookie: admin.cookie, body: { hidden: true } });
    expect(hide.status).toBe(200);
    expect(await hide.json()).toEqual({ ok: true });
    expect(await env.DB.prepare('SELECT hidden FROM sightings WHERE id = ?').bind(id).first('hidden')).toBe(1);

    const list = await get<{ sightings: Array<{ id: string; hidden: boolean }> }>('/api/admin/sightings', admin.cookie);
    expect(list.sightings.find((s) => s.id === id)?.hidden).toBe(true);

    await call(`/api/admin/sightings/${id}`, { method: 'PATCH', cookie: admin.cookie, body: { hidden: false } });
    expect(await env.DB.prepare('SELECT hidden FROM sightings WHERE id = ?').bind(id).first('hidden')).toBe(0);
  });

  it('answers 404 for an unknown sighting', async () => {
    const admin = await asAdmin();
    const res = await call('/api/admin/sightings/no-such-id', { method: 'PATCH', cookie: admin.cookie, body: { hidden: true } });
    expect(res.status).toBe(404);
  });

  it('returns every sighting once across pages of 50, newest first', async () => {
    const admin = await asAdmin();
    const student = await signedIn();
    const base = Date.now() - 1_000_000;
    for (let i = 0; i < 53; i++) await addSighting({ userId: student.id, seenAt: base + i * 1000 });

    const first = (await (await call('/api/admin/sightings', { cookie: admin.cookie })).json()) as {
      sightings: Array<{ id: string; seenAt: number; hidden: boolean; userEmail: string | null; plateNumber: string; stopName: string | null }>;
      nextBefore: number | null;
    };
    expect(first.sightings).toHaveLength(50);
    expect(first.sightings[0]).toMatchObject({ plateNumber: 'VFK307', stopName: 'Sports Complex', hidden: false, userEmail: 'student@up.edu.ph' });
    expect(first.nextBefore).toBe(first.sightings[49]!.seenAt);

    const second = (await (await call(`/api/admin/sightings?before=${first.nextBefore}`, { cookie: admin.cookie })).json()) as {
      sightings: Array<{ id: string }>;
      nextBefore: number | null;
    };
    expect(second.sightings).toHaveLength(3);
    expect(second.nextBefore).toBeNull();

    const ids = [...first.sightings, ...second.sightings].map((s) => s.id);
    expect(new Set(ids).size).toBe(53);
  });

  it('refuses a non-numeric before', async () => {
    const admin = await asAdmin();
    const res = await call('/api/admin/sightings?before=yesterday', { cookie: admin.cookie });
    expect(res.status).toBe(422);
  });
});

describe('users', () => {
  it('finds users by name or email, case-insensitively', async () => {
    const admin = await asAdmin();
    await signedIn('plain.person@up.edu.ph', 'Plain Person');
    const res = await call('/api/admin/users?search=PLAIN', { cookie: admin.cookie });
    const { users } = (await res.json()) as { users: Array<{ email: string }> };
    expect(users.map((u) => u.email)).toEqual(['plain.person@up.edu.ph']);
  });

  it('treats % and _ in the search as ordinary characters', async () => {
    const admin = await asAdmin();
    await signedIn('odd@up.edu.ph', 'Odd%Name');
    await signedIn('other@up.edu.ph', 'Other Person');
    await signedIn('under_score@up.edu.ph', 'Under Score');

    const percent = await get<{ users: Array<{ name: string }> }>('/api/admin/users?search=%25', admin.cookie);
    expect(percent.users.map((u) => u.name)).toEqual(['Odd%Name']);

    const underscore = await get<{ users: Array<{ email: string }> }>('/api/admin/users?search=_', admin.cookie);
    expect(underscore.users.map((u) => u.email)).toEqual(['under_score@up.edu.ph']);
  });

  it('lists users with admin flag and visible report count', async () => {
    const admin = await asAdmin();
    const student = await signedIn('counted@up.edu.ph', 'Counted Student');
    await addSighting({ userId: student.id });
    await addSighting({ userId: student.id, hidden: 1 });
    const { users } = (await (await call('/api/admin/users?search=counted', { cookie: admin.cookie })).json()) as {
      users: Array<{ id: string; isAdmin: boolean; suspended: boolean; reportCount: number }>;
    };
    expect(users).toEqual([expect.objectContaining({ id: student.id, isAdmin: false, suspended: false, reportCount: 1 })]);
    const who = await get<{ users: Array<{ isAdmin: boolean }> }>('/api/admin/users?search=ada', admin.cookie);
    expect(who.users[0]).toMatchObject({ isAdmin: true });
  });

  it('suspends a user, signs them out and blocks sign-in', async () => {
    const admin = await asAdmin();
    const student = await signedIn('bad@up.edu.ph', 'Bad Actor');
    expect((await call('/api/admin/vehicles', { cookie: student.cookie })).status).toBe(403);
    const res = await call(`/api/admin/users/${student.id}`, { method: 'PATCH', cookie: admin.cookie, body: { suspended: true } });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });

    expect((await call('/api/admin/vehicles', { cookie: student.cookie })).status).toBe(401);
    expect(await env.DB.prepare('SELECT COUNT(*) AS n FROM sessions WHERE user_id = ?').bind(student.id).first('n')).toBe(0);

    const retry = await call('/api/auth/dev', { method: 'POST', body: { email: 'bad@up.edu.ph' } });
    expect(retry.status).toBe(403);
    expect(await retry.json()).toMatchObject({ error: { code: 'SUSPENDED' } });
  });

  it('unsuspends a user', async () => {
    const admin = await asAdmin();
    const student = await signedIn('again@up.edu.ph', 'Second Chance');
    await call(`/api/admin/users/${student.id}`, { method: 'PATCH', cookie: admin.cookie, body: { suspended: true } });
    const res = await call(`/api/admin/users/${student.id}`, { method: 'PATCH', cookie: admin.cookie, body: { suspended: false } });
    expect(res.status).toBe(200);
    expect(await env.DB.prepare('SELECT suspended FROM users WHERE id = ?').bind(student.id).first('suspended')).toBe(0);
  });

  it('refuses to suspend an admin', async () => {
    const admin = await asAdmin();
    const res = await call(`/api/admin/users/${admin.id}`, { method: 'PATCH', cookie: admin.cookie, body: { suspended: true } });
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: { code: 'CANNOT_SUSPEND_ADMIN' } });
    expect(await env.DB.prepare('SELECT suspended FROM users WHERE id = ?').bind(admin.id).first('suspended')).toBe(0);
  });

  it('answers 404 for an unknown user', async () => {
    const admin = await asAdmin();
    const res = await call('/api/admin/users/nobody', { method: 'PATCH', cookie: admin.cookie, body: { suspended: true } });
    expect(res.status).toBe(404);
  });
});
