import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { COMMENT_MAX } from '../../SHARED/rules';
import { addDriver, addRating, addRatings, asAdmin, call, get, signedIn, webp } from './helpers';

const MIN = 60_000;

type Driver = { id: number; nickname: string; photoUrl: string | null; average: number | null; ratingCount: number };
type OwnRating = { id: string; stars: number; tags: string[]; comment: string; hidden: boolean };
type Page = {
  driver: Driver; vehicle: { id: number; plateNumber: string; bodyNumber: string };
  stars: { stars: number; count: number }[]; tags: { id: string; count: number }[]; mine: OwnRating | null;
};
type Review = { id: string; stars: number; tags: string[]; comment: string; month: string };
type Reviews = { reviews: Review[]; nextBefore: string | null };

const rate = (driverId: number | string, cookie: string | undefined, body: unknown) =>
  call(`/api/drivers/${driverId}/rating`, { method: 'PUT', cookie, body });
const switchOff = (vehicleId: number) => env.DB.prepare('UPDATE vehicles SET is_active = 0 WHERE id = ?').bind(vehicleId).run();
const countRatings = () => env.DB.prepare('SELECT COUNT(*) AS n FROM driver_ratings').first('n');

describe('drivers in GET /transit', () => {
  it('gives each vehicle its driver, or null', async () => {
    const id = await addDriver(2, 'Kuya Jun');
    const sam = await signedIn();
    const ben = await signedIn('ben@up.edu.ph');
    const ada = await signedIn('ada@up.edu.ph');
    await addRating({ driverId: id, userId: sam.id, stars: 5 });
    await addRating({ driverId: id, userId: ben.id, stars: 4 });
    await addRating({ driverId: id, userId: ada.id, stars: 4 });
    const { vehicles } = await get<{ vehicles: unknown[] }>('/api/transit');
    expect(vehicles).toEqual([
      { id: 1, plateNumber: 'VFK307', bodyNumber: '01', type: 'ikot', driver: null, sightings: [] },
      {
        id: 2, plateNumber: 'GAP670', bodyNumber: '02', type: 'ikot', sightings: [],
        driver: { id, nickname: 'Kuya Jun', photoUrl: null, average: 4.3, ratingCount: 3 },
      },
    ]);
  });

  it('has no average before the first rating', async () => {
    await addDriver();
    const { vehicles } = await get<{ vehicles: { driver: Driver }[] }>('/api/transit');
    expect(vehicles[0]!.driver).toMatchObject({ average: null, ratingCount: 0 });
  });
});

describe('GET /drivers/:id', () => {
  it('gives the driver, the vehicle, and how often each number of stars and each tag was chosen', async () => {
    const id = await addDriver();
    const people = await Promise.all(['a', 'b', 'c', 'd'].map((name) => signedIn(`${name}@up.edu.ph`)));
    await addRating({ driverId: id, userId: people[0]!.id, stars: 5, tags: ['clean', 'safe'] });
    await addRating({ driverId: id, userId: people[1]!.id, stars: 5, tags: ['clean'] });
    await addRating({ driverId: id, userId: people[2]!.id, stars: 2 });
    await addRating({ driverId: id, userId: people[3]!.id, stars: 1, tags: ['helpful'], hidden: 1 });
    expect(await get(`/api/drivers/${id}`)).toEqual({
      driver: { id, nickname: 'Mang Boy', photoUrl: null, average: 4, ratingCount: 3 },
      vehicle: { id: 1, plateNumber: 'VFK307', bodyNumber: '01' },
      stars: [{ stars: 5, count: 2 }, { stars: 4, count: 0 }, { stars: 3, count: 0 }, { stars: 2, count: 1 }, { stars: 1, count: 0 }],
      tags: [{ id: 'clean', count: 2 }, { id: 'safe', count: 1 }],
      mine: null,
    });
  });

  it("gives a student their own rating, and nobody else's", async () => {
    const id = await addDriver();
    const sam = await signedIn();
    const ben = await signedIn('ben@up.edu.ph');
    const mine = await addRating({ driverId: id, userId: sam.id, stars: 3, tags: ['safe'], comment: 'Fine', hidden: 1 });
    expect((await get<Page>(`/api/drivers/${id}`, sam.cookie)).mine)
      .toEqual({ id: mine, stars: 3, tags: ['safe'], comment: 'Fine', hidden: true });
    expect((await get<Page>(`/api/drivers/${id}`, ben.cookie)).mine).toBeNull();
  });
});

it('answers 404 everywhere for a driver who does not exist or whose vehicle is switched off', async () => {
  const sam = await signedIn();
  const id = await addDriver();
  await env.DB.prepare("UPDATE drivers SET photo = x'FFD8FF', photo_type = 'image/jpeg'").run();
  await switchOff(1);
  for (const driver of [id, 99, 'abc']) {
    for (const path of ['', '/reviews', '/photo']) {
      const res = await call(`/api/drivers/${driver}${path}`);
      expect(res.status, `${driver}${path}`).toBe(404);
      expect(res.headers.get('Cache-Control')).toBe('no-store');
    }
    expect((await rate(driver, sam.cookie, { stars: 5 })).status).toBe(404);
  }
  expect(await countRatings()).toBe(0);
});

describe('PUT /drivers/:id/rating', () => {
  it('refuses guests', async () => {
    const res = await rate(await addDriver(), undefined, { stars: 5 });
    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ error: { code: 'SIGN_IN_REQUIRED' } });
  });

  it('needs only the stars', async () => {
    const id = await addDriver();
    const sam = await signedIn();
    const res = await rate(id, sam.cookie, { stars: 4 });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ mine: { id: expect.any(String), stars: 4, tags: [], comment: '', hidden: false } });
  });

  it('keeps one rating per student, and changing it moves the average', async () => {
    const id = await addDriver();
    const other = await addDriver(2);
    const sam = await signedIn();
    const ben = await signedIn('ben@up.edu.ph');
    await rate(id, ben.cookie, { stars: 5 });
    await rate(other, sam.cookie, { stars: 1 });
    const first = (await (await rate(id, sam.cookie, { stars: 2, tags: ['safe'], comment: '  Good  ' })).json()) as { mine: OwnRating };
    expect(first.mine).toMatchObject({ tags: ['safe'], comment: 'Good' });
    expect((await get<Page>(`/api/drivers/${id}`)).driver).toMatchObject({ average: 3.5, ratingCount: 2 });

    const second = (await (await rate(id, sam.cookie, { stars: 4 })).json()) as { mine: OwnRating };
    expect(second.mine).toEqual({ id: first.mine.id, stars: 4, tags: [], comment: '', hidden: false });
    expect((await get<Page>(`/api/drivers/${id}`)).driver).toMatchObject({ average: 4.5, ratingCount: 2 });
    expect((await get<Page>(`/api/drivers/${other}`)).driver).toMatchObject({ average: 1, ratingCount: 1 });
  });

  it('counts a rating once when it is sent several times at once', async () => {
    const id = await addDriver();
    const sam = await signedIn();
    const all = await Promise.all([1, 2, 3, 4].map(() => rate(id, sam.cookie, { stars: 3 })));
    expect(all.map((res) => res.status)).toEqual([200, 200, 200, 200]);
    expect((await get<Page>(`/api/drivers/${id}`)).driver).toMatchObject({ average: 3, ratingCount: 1 });
  });

  it('keeps a hidden review hidden and out of the average when it is changed', async () => {
    const id = await addDriver();
    const sam = await signedIn();
    const ben = await signedIn('ben@up.edu.ph');
    await rate(id, ben.cookie, { stars: 5 });
    await addRating({ driverId: id, userId: sam.id, stars: 1, hidden: 1 });
    const res = await rate(id, sam.cookie, { stars: 2, tags: ['clean'], comment: 'Changed' });
    expect(await res.json()).toMatchObject({ mine: { stars: 2, comment: 'Changed', hidden: true } });
    const page = await get<Page>(`/api/drivers/${id}`);
    expect(page.driver).toMatchObject({ average: 5, ratingCount: 1 });
    expect(page.tags).toEqual([]);
    expect(page.stars.map(({ count }) => count)).toEqual([1, 0, 0, 0, 0]);
    expect((await get<Reviews>(`/api/drivers/${id}/reviews`)).reviews).toHaveLength(1);
  });

  it.each([
    ['no stars', {}],
    ['0 stars', { stars: 0 }],
    ['6 stars', { stars: 6 }],
    ['half a star', { stars: 4.5 }],
    ['stars as text', { stars: '5' }],
    ['an unknown tag', { stars: 5, tags: ['rude'] }],
    ['a repeated tag', { stars: 5, tags: ['safe', 'safe'] }],
    ['a comment that is too long', { stars: 5, comment: 'a'.repeat(COMMENT_MAX + 1) }],
  ])('refuses %s', async (_, body) => {
    const sam = await signedIn();
    const res = await rate(await addDriver(), sam.cookie, body);
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ error: { code: 'VALIDATION' } });
    expect(await countRatings()).toBe(0);
  });

  it('accepts a comment of exactly the longest length', async () => {
    const sam = await signedIn();
    expect((await rate(await addDriver(), sam.cookie, { stars: 5, comment: ` ${'a'.repeat(COMMENT_MAX)} ` })).status).toBe(200);
  });
});

describe('GET /drivers/:id/reviews', () => {
  async function readAll(path: string) {
    const reviews: Review[] = [];
    const sizes: number[] = [];
    let before: string | null = null;
    do {
      const page: Reviews = await get<Reviews>(`${path}${before ? `?before=${before}` : ''}`);
      sizes.push(page.reviews.length);
      reviews.push(...page.reviews);
      before = page.nextBefore;
    } while (before);
    return { reviews, sizes };
  }

  it('pages through everything once, last changed first, even when reviews share a time', async () => {
    const id = await addDriver();
    const now = Date.now();
    const added = await addRatings(id, 45, (i) => now - Math.floor(i / 9) * MIN);
    await addRatings(await addDriver(2), 1, () => now);
    const { reviews, sizes } = await readAll(`/api/drivers/${id}/reviews`);
    expect(sizes).toEqual([20, 20, 5]);
    expect(new Set(reviews.map((r) => r.id))).toEqual(new Set(added));
    // Each group of nine shares a time, so its reviews come before all those of the next group.
    expect(reviews.map((r) => Math.floor(added.indexOf(r.id) / 9))).toEqual(added.map((_, i) => Math.floor(i / 9)));
  });

  it('says there is no more when a page is exactly full', async () => {
    const id = await addDriver();
    await addRatings(id, 20, (i) => 1000 + i);
    expect((await readAll(`/api/drivers/${id}/reviews`)).sizes).toEqual([20]);
  });

  it('moves a changed review to the front', async () => {
    const id = await addDriver();
    const sam = await signedIn();
    const own = await addRating({ driverId: id, userId: sam.id, updatedAt: 500 });
    await addRatings(id, 2, (i) => 1000 + i);
    await rate(id, sam.cookie, { stars: 1 });
    expect((await get<Reviews>(`/api/drivers/${id}/reviews`)).reviews[0]!.id).toBe(own);
  });

  it('can continue from a review that was hidden since', async () => {
    const id = await addDriver();
    const [older, edge] = await addRatings(id, 2, (i) => 1000 + i);
    await env.DB.prepare('UPDATE driver_ratings SET hidden = 1 WHERE id = ?').bind(edge!).run();
    expect((await get<Reviews>(`/api/drivers/${id}/reviews?before=${edge}`)).reviews.map((r) => r.id)).toEqual([older]);
  });

  // Its old place is gone, so the list starts again behind it. Repeating is fine, skipping is not.
  it('skips nothing when the review to continue from was changed since', async () => {
    const id = await addDriver();
    const added = await addRatings(id, 45, (i) => 10_000 - i);
    const first = await get<Reviews>(`/api/drivers/${id}/reviews`);
    const before = first.nextBefore!;
    await env.DB.prepare('UPDATE driver_ratings SET updated_at = ? WHERE id = ?').bind(Date.now(), before).run();
    const seen = new Set(first.reviews.map((r) => r.id));
    let next: string | null = before;
    let pages = 0;
    while (next && pages++ < 5) {
      const page: Reviews = await get<Reviews>(`/api/drivers/${id}/reviews?before=${next}`);
      for (const { id: review } of page.reviews) seen.add(review);
      next = page.nextBefore;
    }
    expect(next).toBeNull();
    expect(seen).toEqual(new Set(added));
  });

  it("answers 404 for a review that is unknown or another driver's", async () => {
    const id = await addDriver();
    const [elsewhere] = await addRatings(await addDriver(2), 1, () => 1000);
    for (const before of ['nope', '', elsewhere]) {
      expect((await call(`/api/drivers/${id}/reviews?before=${before}`)).status, before).toBe(404);
    }
  });

  it('gives only the month, in Manila', async () => {
    const id = await addDriver();
    const sam = await signedIn();
    const ben = await signedIn('ben@up.edu.ph');
    // Manila is 8 hours ahead: one millisecond before its new year, and the new year itself.
    await addRating({ driverId: id, userId: sam.id, updatedAt: Date.UTC(2026, 11, 31, 16) - 1 });
    await addRating({ driverId: id, userId: ben.id, updatedAt: Date.UTC(2026, 11, 31, 16) });
    const { reviews } = await get<Reviews>(`/api/drivers/${id}/reviews`);
    expect(reviews.map((r) => r.month)).toEqual(['2027-01', '2026-12']);
    expect(Object.keys(reviews[0]!).sort()).toEqual(['comment', 'id', 'month', 'stars', 'tags']);
  });
});

it('says nothing public about who wrote a review, or when', async () => {
  const id = await addDriver();
  const me = await signedIn('private@up.edu.ph', 'Privacy Person');
  const at = 1_790_000_123_456;
  await addRating({ driverId: id, userId: me.id, comment: 'Kind', updatedAt: at });
  const secrets = [me.id, 'Privacy Person', 'private@up.edu.ph', String(at), String(at).slice(0, 10), new Date(at).toISOString().slice(0, 10)];
  for (const path of ['/api/transit', `/api/drivers/${id}`, `/api/drivers/${id}/reviews`]) {
    for (const cookie of [undefined, me.cookie]) {
      const text = await (await call(path, { cookie })).text();
      for (const secret of secrets) expect(text, path).not.toContain(secret);
    }
  }
});

describe('GET /drivers/:id/photo', () => {
  it('serves the photo from the cache for a day, and never as another type', async () => {
    const admin = await asAdmin();
    const photo = webp(5000);
    const added = await call('/api/admin/drivers', { method: 'POST', cookie: admin.cookie, body: { vehicleId: 1, nickname: 'Jun', photo } });
    const { photoUrl } = (await added.json()) as Driver;
    const res = await call(photoUrl!);
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('image/webp');
    expect(res.headers.get('Cache-Control')).toBe('private, max-age=86400');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(Uint8Array.from(atob(photo), (ch) => ch.charCodeAt(0)));
  });

  it('answers 404 without a photo, and does not let that be stored', async () => {
    const res = await call(`/api/drivers/${await addDriver()}/photo`);
    expect(res.status).toBe(404);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });

  it('leaves everything else out of the cache', async () => {
    const id = await addDriver();
    for (const path of ['/api/transit', `/api/drivers/${id}`, `/api/drivers/${id}/reviews`]) {
      expect((await call(path)).headers.get('Cache-Control'), path).toBe('no-store');
    }
  });
});
