import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { asAdmin, call, get } from './helpers';

type Fares = { regular: number; special: { stopIds: [number, number]; pesos: number }[] };

const SPORTS = 1;
const CSM = 2;
const MINTAL = 8;
const START: Fares = { regular: 10, special: [{ stopIds: [SPORTS, MINTAL], pesos: 15 }] };

const publicFares = async () => (await get<{ fares: Fares }>('/api/transit')).fares;

/** Changes fares as an admin. */
async function changer() {
  const { cookie } = await asAdmin();
  return (kind: 'regular' | 'special', body: unknown) => call(`/api/admin/fares/${kind}`, { method: 'PATCH', cookie, body });
}

describe('reading fares', () => {
  it('starts at 10 pesos, and 15 between Sports Complex and Mintal', async () => {
    expect(await publicFares()).toEqual(START);
  });

  it('gives admins the same fares', async () => {
    const { cookie } = await asAdmin();
    expect(await get('/api/admin/fares', cookie)).toEqual(START);
  });
});

describe('the regular fare', () => {
  it('changes, and leaves special prices alone', async () => {
    const change = await changer();
    const res = await change('regular', { pesos: 12 });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(await publicFares()).toEqual({ ...START, regular: 12 });
  });

  it.each([1, 1000])('can be %s', async (pesos) => {
    const change = await changer();
    expect((await change('regular', { pesos })).status).toBe(200);
    expect((await publicFares()).regular).toBe(pesos);
  });

  it.each([0, -5, 1001, 12.5, '12', null, undefined])('cannot be %s', async (pesos) => {
    const change = await changer();
    const res = await change('regular', { pesos });
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ error: { code: 'VALIDATION' } });
    expect(await publicFares()).toEqual(START);
  });
});

describe('the price of one pair', () => {
  it('is one price for both directions', async () => {
    const change = await changer();
    expect((await change('special', { stopIds: [MINTAL, SPORTS], pesos: 18 })).status).toBe(200);
    expect(await publicFares()).toEqual({ regular: 10, special: [{ stopIds: [SPORTS, MINTAL], pesos: 18 }] });
  });

  it('is added for a pair that had none', async () => {
    const change = await changer();
    await change('special', { stopIds: [CSM, MINTAL], pesos: 13 });
    expect((await publicFares()).special).toEqual([...START.special, { stopIds: [CSM, MINTAL], pesos: 13 }]);
  });

  it('is kept when it equals the regular fare', async () => {
    const change = await changer();
    await change('special', { stopIds: [SPORTS, CSM], pesos: 10 });
    expect((await publicFares()).special).toContainEqual({ stopIds: [SPORTS, CSM], pesos: 10 });
  });

  it('goes back to the regular fare with null, in either order and more than once', async () => {
    const change = await changer();
    for (let i = 0; i < 2; i++) expect((await change('special', { stopIds: [MINTAL, SPORTS], pesos: null })).status).toBe(200);
    expect(await publicFares()).toEqual({ regular: 10, special: [] });
  });

  it('stays when one of its stops is switched off', async () => {
    const { cookie } = await asAdmin();
    await call('/api/admin/stops/8', { method: 'PATCH', cookie, body: { isActive: false } });
    expect(await get('/api/admin/fares', cookie)).toEqual(START);
  });

  it.each([
    ['a stop with itself', { stopIds: [CSM, CSM], pesos: 12 }],
    ['one stop', { stopIds: [CSM], pesos: 12 }],
    ['three stops', { stopIds: [1, 2, 3], pesos: 12 }],
    ['a price of 0', { stopIds: [1, 2], pesos: 0 }],
    ['a price over the limit', { stopIds: [1, 2], pesos: 1001 }],
    ['centavos', { stopIds: [1, 2], pesos: 12.5 }],
    ['no price', { stopIds: [1, 2] }],
  ])('refuses %s', async (_, body) => {
    const change = await changer();
    const res = await change('special', body);
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ error: { code: 'VALIDATION' } });
    expect(await publicFares()).toEqual(START);
  });

  it('refuses a stop that does not exist', async () => {
    const change = await changer();
    const res = await change('special', { stopIds: [1, 999], pesos: 12 });
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ error: { code: 'UNKNOWN_STOP' } });
    expect(await publicFares()).toEqual(START);
  });
});

it('the database refuses a second regular fare, and a pair the wrong way round', async () => {
  await expect(env.DB.prepare('INSERT INTO regular_fare (id, pesos) VALUES (2, 11)').run()).rejects.toThrow(/CHECK/);
  await expect(env.DB.prepare('INSERT INTO special_fares (stop_a, stop_b, pesos) VALUES (8, 2, 11)').run()).rejects.toThrow(/CHECK/);
});
