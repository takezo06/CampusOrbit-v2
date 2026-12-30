import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { DRIVER_PHOTO_MAX_BYTES, NICKNAME_MAX } from '../../SHARED/rules';
import { addDriver, addRating, addRatings, asAdmin, call, get, jpeg, signedIn, webp } from './helpers';

type AdminDriver = { id: number; vehicleId: number; nickname: string; photoUrl: string | null; average: number | null; ratingCount: number };
type AdminReview = { id: string; hidden: boolean; updatedAt: number };
type Reviews = { reviews: AdminReview[]; nextBefore: string | null };

let cookie: string;
beforeEach(async () => {
  cookie = (await asAdmin()).cookie;
});

const add = (body: unknown) => call('/api/admin/drivers', { method: 'POST', cookie, body });
const edit = (id: number, body: unknown) => call(`/api/admin/drivers/${id}`, { method: 'PATCH', cookie, body });
const remove = (id: number) => call(`/api/admin/drivers/${id}`, { method: 'DELETE', cookie });
const hide = (id: string, hidden: boolean) => call(`/api/admin/reviews/${id}`, { method: 'PATCH', cookie, body: { hidden } });
const list = async () => (await get<{ drivers: AdminDriver[] }>('/api/admin/drivers', cookie)).drivers;
const driverOf = async (id: number) => (await list()).find((driver) => driver.id === id);
const countRatings = () => env.DB.prepare('SELECT COUNT(*) AS n FROM driver_ratings').first('n');

async function expectError(res: Response, status: number, code: string) {
  expect(res.status).toBe(status);
  expect(await res.json()).toMatchObject({ error: { code } });
}

describe('adding a driver', () => {
  it('answers 201 with the driver', async () => {
    const res = await add({ vehicleId: 1, nickname: '  Mang Boy  ' });
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({
      id: expect.any(Number), vehicleId: 1, nickname: 'Mang Boy', photoUrl: null, average: null, ratingCount: 0,
    });
  });

  it('lists drivers, also of vehicles that are switched off', async () => {
    await add({ vehicleId: 1, nickname: 'Jun' });
    await add({ vehicleId: 3, nickname: 'Boy', photo: webp() });
    expect(await list()).toEqual([
      { id: expect.any(Number), vehicleId: 1, nickname: 'Jun', photoUrl: null, average: null, ratingCount: 0 },
      { id: expect.any(Number), vehicleId: 3, nickname: 'Boy', photoUrl: expect.any(String), average: null, ratingCount: 0 },
    ]);
  });

  it('refuses an unknown vehicle, and a nickname that is empty or too long', async () => {
    await expectError(await add({ vehicleId: 99, nickname: 'Jun' }), 422, 'UNKNOWN_VEHICLE');
    await expectError(await add({ vehicleId: 1, nickname: '   ' }), 422, 'VALIDATION');
    await expectError(await add({ vehicleId: 1, nickname: 'a'.repeat(NICKNAME_MAX + 1) }), 422, 'VALIDATION');
    await expectError(await add({ vehicleId: 1 }), 422, 'VALIDATION');
    expect(await list()).toEqual([]);
  });

  it('lets only one of two admins add a driver to the same jeep at once', async () => {
    const both = await Promise.all([add({ vehicleId: 1, nickname: 'Jun' }), add({ vehicleId: 1, nickname: 'Boy' })]);
    expect(both.map((res) => res.status).sort()).toEqual([201, 409]);
    await expectError(both.find((res) => res.status === 409)!, 409, 'ALREADY_EXISTS');
    expect(await list()).toHaveLength(1);
  });
});

describe('changing the driver of a jeep', () => {
  it('deletes the old driver with their ratings, and starts without any', async () => {
    const old = await addDriver(1, 'Old');
    const other = await addDriver(2, 'Other');
    await addRatings(old, 2, () => 1000);
    await addRatings(other, 1, () => 1000);
    const res = await add({ vehicleId: 1, nickname: 'New', replaces: old });
    expect(res.status).toBe(201);
    const driver = (await res.json()) as AdminDriver;
    expect(driver).toMatchObject({ nickname: 'New', average: null, ratingCount: 0 });
    expect(driver.id).not.toBe(old);
    expect((await call(`/api/drivers/${old}`)).status).toBe(404);
    expect((await list()).map((d) => d.nickname)).toEqual(['New', 'Other']);
    expect(await countRatings()).toBe(1);
  });

  it('deletes nothing when the jeep has a different driver by now', async () => {
    const current = await addDriver(1, 'Current');
    const elsewhere = await addDriver(2, 'Elsewhere');
    await addRatings(current, 2, () => 1000);
    await addRatings(elsewhere, 1, () => 1000);
    for (const replaces of [undefined, 999, elsewhere]) {
      await expectError(await add({ vehicleId: 1, nickname: 'New', replaces }), 409, 'ALREADY_EXISTS');
    }
    expect(await list()).toMatchObject([{ nickname: 'Current', ratingCount: 2 }, { nickname: 'Elsewhere', ratingCount: 1 }]);
    expect(await countRatings()).toBe(3);
  });

  it('lets only one of two admins change the same driver at once', async () => {
    const old = await addDriver();
    const both = await Promise.all(['A', 'B'].map((nickname) => add({ vehicleId: 1, nickname, replaces: old })));
    expect(both.map((res) => res.status).sort()).toEqual([201, 409]);
    expect(await list()).toHaveLength(1);
  });

  it('simply adds the driver when the old one is already gone', async () => {
    const elsewhere = await addDriver(2);
    await addRatings(elsewhere, 1, () => 1000);
    expect((await add({ vehicleId: 1, nickname: 'New', replaces: elsewhere })).status).toBe(201);
    expect(await list()).toHaveLength(2);
    expect(await countRatings()).toBe(1);
  });

  it('deletes nothing when the vehicle is unknown', async () => {
    const old = await addDriver();
    await expectError(await add({ vehicleId: 99, nickname: 'New', replaces: old }), 422, 'UNKNOWN_VEHICLE');
    expect(await list()).toHaveLength(1);
  });
});

describe('editing a driver', () => {
  it('changes the nickname and keeps the ratings and photo', async () => {
    const { id, photoUrl } = (await (await add({ vehicleId: 1, nickname: 'Jun', photo: webp() })).json()) as AdminDriver;
    await addRatings(id, 1, () => 1000);
    const res = await edit(id, { nickname: ' Boy ' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ id, vehicleId: 1, nickname: 'Boy', photoUrl, average: 5, ratingCount: 1 });
  });

  it('gives a changed photo a new address, and removes it with null', async () => {
    const { id, photoUrl } = (await (await add({ vehicleId: 1, nickname: 'Jun', photo: webp() })).json()) as AdminDriver;
    expect(photoUrl).toMatch(new RegExp(`^/api/drivers/${id}/photo\\?v=\\d+$`));
    const changed = (await (await edit(id, { photo: jpeg() })).json()) as AdminDriver;
    expect(changed).toMatchObject({ nickname: 'Jun' });
    expect(changed.photoUrl).not.toBe(photoUrl);
    expect((await call(changed.photoUrl!)).headers.get('Content-Type')).toBe('image/jpeg');

    expect(await (await edit(id, { photo: null })).json()).toMatchObject({ photoUrl: null });
    expect((await call(changed.photoUrl!)).status).toBe(404);
    const again = (await (await edit(id, { photo: jpeg() })).json()) as AdminDriver;
    expect([photoUrl, changed.photoUrl]).not.toContain(again.photoUrl);
  });

  it('refuses an empty edit, and answers 404 for an unknown driver', async () => {
    await expectError(await edit(await addDriver(), {}), 422, 'VALIDATION');
    await expectError(await edit(999, { nickname: 'Jun' }), 404, 'NOT_FOUND');
  });
});

describe('photos', () => {
  const text = (value: string) => btoa(value);

  it.each([
    ['nothing', ''],
    ['something that is not base64', '***'],
    ['a data: address', `data:image/webp;base64,${webp()}`],
    ['a web page', text('<html><script>alert(1)</script></html>')],
    ['a PNG', text('\x89PNG\r\n\x1a\n0000000000')],
    ['a RIFF file that is not WebP', text('RIFF0000WAVEfmt ')],
    ['WEBP without RIFF', text('00000000WEBPVP8 ')],
    ['one byte too many', webp(DRIVER_PHOTO_MAX_BYTES + 1)],
    ['far too much', 'A'.repeat(DRIVER_PHOTO_MAX_BYTES * 2)],
  ])('refuses %s', async (_, photo) => {
    await expectError(await add({ vehicleId: 1, nickname: 'Jun', photo }), 422, 'VALIDATION');
    expect(await list()).toEqual([]);
    const id = await addDriver();
    await expectError(await edit(id, { photo }), 422, 'VALIDATION');
    expect((await call(`/api/drivers/${id}/photo`)).status).toBe(404);
  });

  it('accepts the largest size', async () => {
    const res = await add({ vehicleId: 1, nickname: 'Jun', photo: jpeg(DRIVER_PHOTO_MAX_BYTES) });
    expect(res.status).toBe(201);
    const { photoUrl } = (await res.json()) as AdminDriver;
    expect((await (await call(photoUrl!)).arrayBuffer()).byteLength).toBe(DRIVER_PHOTO_MAX_BYTES);
  });
});

describe('removing a driver', () => {
  it('deletes the driver and their ratings, and never uses the id again', async () => {
    const id = await addDriver();
    await addRatings(id, 2, () => 1000);
    const res = await remove(id);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(await list()).toEqual([]);
    expect(await countRatings()).toBe(0);
    expect(await addDriver()).toBeGreaterThan(id);
    await expectError(await remove(id), 404, 'NOT_FOUND');
  });
});

describe('reviews', () => {
  it('shows who wrote each review, and which driver it is about', async () => {
    const driverId = await addDriver(3, 'Boy');
    const sam = await signedIn();
    const id = await addRating({ driverId, userId: sam.id, stars: 2, tags: ['clean'], comment: 'Late', hidden: 1, updatedAt: 1234 });
    expect(await get('/api/admin/reviews', cookie)).toEqual({
      reviews: [{
        id, nickname: 'Boy', plateNumber: 'ABX123', stars: 2, tags: ['clean'], comment: 'Late', updatedAt: 1234, hidden: true,
        userName: 'Sam Student', userEmail: 'student@up.edu.ph',
      }],
      nextBefore: null,
    });
  });

  it('hides a review from the page, the average and the counts, and shows it again', async () => {
    const driverId = await addDriver();
    const sam = await signedIn();
    const ben = await signedIn('ben@up.edu.ph');
    const bad = await addRating({ driverId, userId: sam.id, stars: 1, tags: ['clean'] });
    await addRating({ driverId, userId: ben.id, stars: 5 });

    const res = await hide(bad, true);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    await hide(bad, true);
    expect(await driverOf(driverId)).toMatchObject({ average: 5, ratingCount: 1 });
    expect(await get(`/api/drivers/${driverId}`)).toMatchObject({ driver: { average: 5, ratingCount: 1 }, tags: [] });
    expect((await get<Reviews>(`/api/drivers/${driverId}/reviews`)).reviews).toHaveLength(1);

    await hide(bad, false);
    expect(await driverOf(driverId)).toMatchObject({ average: 3, ratingCount: 2 });
  });

  it('has no average when the only review is hidden', async () => {
    const driverId = await addDriver();
    const [id] = await addRatings(driverId, 1, () => 1000);
    await hide(id!, true);
    expect(await driverOf(driverId)).toMatchObject({ average: null, ratingCount: 0 });
  });

  it('returns every review once across pages of 50, last changed first', async () => {
    const added = [
      ...await addRatings(await addDriver(1), 30, () => 5000),
      ...await addRatings(await addDriver(2), 25, (i) => 4000 - i),
    ];
    const first = await get<Reviews>('/api/admin/reviews', cookie);
    expect(first.reviews).toHaveLength(50);
    // The review to continue from may be hidden in between.
    await hide(first.nextBefore!, true);
    const second = await get<Reviews>(`/api/admin/reviews?before=${first.nextBefore}`, cookie);
    expect(second.nextBefore).toBeNull();
    const all = [...first.reviews, ...second.reviews];
    expect(all).toHaveLength(55);
    expect(new Set(all.map((r) => r.id))).toEqual(new Set(added));
    const times = all.map((r) => r.updatedAt);
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it('answers 404 for an unknown review, and refuses anything but true or false', async () => {
    await expectError(await hide('nope', true), 404, 'NOT_FOUND');
    await expectError(await call('/api/admin/reviews?before=nope', { cookie }), 404, 'NOT_FOUND');
    await expectError(await call('/api/admin/reviews/nope', { method: 'PATCH', cookie, body: { hidden: 1 } }), 422, 'VALIDATION');
  });
});
