import { env } from 'cloudflare:workers';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BADGES, manilaDayStart } from '../../SHARED/rules';
import { addConfirmation, addSighting, asAdmin, call, get, signedIn } from './helpers';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
/** Noon in Manila on 29 Dec 2026. The clock is fixed, so no test depends on the hour it runs. */
const NOON = Date.UTC(2026, 11, 29, 4);
const MIDNIGHT = manilaDayStart(NOON);

type Student = { id: string; cookie: string };
type Me = {
  points: number; level: number; reportCount: number; serverTime: number;
  today: { points: number; confirmPoints: number; lastPaidConfirmAt: number | null };
  confirmed: string[];
  badges: { id: string; have: number; need: number }[];
  recent: { id: string; points: number; confirmations: number; bonus: number; hidden: boolean }[];
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOON });
});
afterEach(() => {
  vi.useRealTimers();
});

const at = (ms: number) => vi.setSystemTime(ms);
const student = (name: string) => signedIn(`${name.toLowerCase()}@up.edu.ph`, `${name} Santos`);
const me = (who: Student) => get<Me>('/api/me', who.cookie);
const confirm = (who: Student, id: string) => call(`/api/sightings/${id}/confirm`, { method: 'POST', cookie: who.cookie });

async function confirmed(who: Student, id: string): Promise<{ confirmations: number; points: number }> {
  const res = await confirm(who, id);
  expect(res.status).toBe(200);
  return res.json();
}

/** Sends a report seen `ageMs` ago and gives the points it earned. */
async function reportPoints(who: Student, ageMs = 0): Promise<number> {
  const now = Date.now();
  const body = { id: crypto.randomUUID(), vehicleId: 1, stopId: 1, note: '', seenAt: now - ageMs, sentAt: now };
  const res = await call('/api/sightings', { method: 'POST', cookie: who.cookie, body });
  expect(res.status).toBe(201);
  return (await res.json<{ points: number }>()).points;
}

async function setHidden(id: string, hidden: boolean): Promise<void> {
  await env.DB.prepare('UPDATE sightings SET hidden = ? WHERE id = ?').bind(hidden ? 1 : 0, id).run();
}

describe('points for confirming', () => {
  it('pays 2, and a repeat gets the same answer without paying again, even once the sighting is old or hidden', async () => {
    const [ana, ben, cara] = [await student('Ana'), await student('Ben'), await student('Cara')];
    const id = await addSighting({ userId: ana.id });
    expect(await confirmed(ben, id)).toEqual({ confirmations: 1, points: 2 });
    // Later than the wait between paid confirmations, so only the repeat check stops a second award.
    at(NOON + 10 * MIN);
    expect(await confirmed(ben, id)).toEqual({ confirmations: 1, points: 2 });
    await confirmed(cara, id);
    at(NOON + 2 * HOUR);
    expect(await confirmed(ben, id)).toEqual({ confirmations: 2, points: 2 });
    await setHidden(id, true);
    expect(await confirmed(ben, id)).toEqual({ confirmations: 2, points: 2 });
    expect((await me(ben)).today).toEqual({ points: 2, confirmPoints: 2, lastPaidConfirmAt: NOON });
  });

  it('counts one within 5 minutes of the last paid one, but pays 0 for it', async () => {
    const [ana, ben] = [await student('Ana'), await student('Ben')];
    const ids = [await addSighting({ userId: ana.id }), await addSighting({ userId: ana.id }), await addSighting({ userId: ana.id })] as const;
    expect(await confirmed(ben, ids[0])).toEqual({ confirmations: 1, points: 2 });
    at(NOON + 5 * MIN - 1);
    expect(await confirmed(ben, ids[1])).toEqual({ confirmations: 1, points: 0 });
    // The unpaid one does not start the wait again.
    at(NOON + 5 * MIN);
    expect(await confirmed(ben, ids[2])).toEqual({ confirmations: 1, points: 2 });
  });

  it('keeps the wait across midnight', async () => {
    const [ana, ben] = [await student('Ana'), await student('Ben')];
    at(MIDNIGHT - MIN);
    const ids = [await addSighting({ userId: ana.id }), await addSighting({ userId: ana.id })] as const;
    expect(await confirmed(ben, ids[0])).toMatchObject({ points: 2 });
    at(MIDNIGHT + MIN);
    expect(await confirmed(ben, ids[1])).toMatchObject({ points: 0 });
    // The phone needs the time of yesterday's to know this too.
    expect((await me(ben)).today).toEqual({ points: 0, confirmPoints: 0, lastPaidConfirmAt: MIDNIGHT - MIN });
  });

  it('pays 0 for the 11th paid one of a day, and pays again the next day', async () => {
    const [ana, ben] = [await student('Ana'), await student('Ben')];
    const paid: number[] = [];
    for (let i = 0; i <= 10; i++) {
      at(NOON + i * 5 * MIN);
      paid.push((await confirmed(ben, await addSighting({ userId: ana.id }))).points);
    }
    expect(paid).toEqual([2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 0]);
    at(MIDNIGHT + DAY);
    expect(await confirmed(ben, await addSighting({ userId: ana.id }))).toMatchObject({ points: 2 });
  });

  it.each([[18, 2], [19, 1], [20, 0]])('with %i of the 20 earned, pays %i', async (earned, expected) => {
    const [ana, ben] = [await student('Ana'), await student('Ben')];
    const earlier = await addSighting({ userId: ana.id, seenAt: NOON - HOUR });
    await addConfirmation({ sightingId: earlier, userId: ben.id, createdAt: NOON - HOUR, points: earned });
    expect(await confirmed(ben, await addSighting({ userId: ana.id }))).toEqual({ confirmations: 1, points: expected });
  });

  it('pays once when one student confirms ten sightings at the same time', async () => {
    const [ana, ben] = [await student('Ana'), await student('Ben')];
    const ids: string[] = [];
    for (let i = 0; i < 10; i++) ids.push(await addSighting({ userId: ana.id }));
    const answers = await Promise.all(ids.map((id) => confirmed(ben, id)));
    expect(answers.map((a) => a.points).sort()).toEqual([0, 0, 0, 0, 0, 0, 0, 0, 0, 2]);
    expect(answers.every((a) => a.confirmations === 1)).toBe(true);
    expect((await me(ben)).points).toBe(2);
  });

  it('gives the same answer to ten copies of one confirmation at the same time', async () => {
    const [ana, ben] = [await student('Ana'), await student('Ben')];
    const id = await addSighting({ userId: ana.id });
    const answers = await Promise.all(Array.from({ length: 10 }, () => confirmed(ben, id)));
    expect(answers).toEqual(Array(10).fill({ confirmations: 1, points: 2 }));
    expect((await me(ben)).points).toBe(2);
  });
});

describe('the daily limit of 100', () => {
  /** Gives a student points earlier today: a report, a confirmation and a bonus, which share the limit. */
  async function earnedToday(who: Student, total: number): Promise<void> {
    const other = await student('Other');
    const own = await addSighting({ userId: who.id, seenAt: NOON - HOUR, points: total - 7 });
    await addConfirmation({ sightingId: own, userId: other.id, createdAt: NOON - HOUR, authorPoints: 5 });
    const theirs = await addSighting({ userId: other.id, seenAt: NOON - HOUR });
    await addConfirmation({ sightingId: theirs, userId: who.id, createdAt: NOON - HOUR, points: 2 });
    expect((await me(who)).today.points).toBe(total);
  }

  it('cuts a report to 6 at 94 points', async () => {
    const ben = await student('Ben');
    await earnedToday(ben, 94);
    expect(await reportPoints(ben)).toBe(6);
    expect((await me(ben)).today.points).toBe(100);
  });

  it('cuts a confirmation to 1 at 99 points', async () => {
    const [ana, ben] = [await student('Ana'), await student('Ben')];
    await earnedToday(ben, 99);
    expect(await confirmed(ben, await addSighting({ userId: ana.id }))).toEqual({ confirmations: 1, points: 1 });
  });

  it('pays 0 for both at 100 points', async () => {
    const [ana, ben] = [await student('Ana'), await student('Ben')];
    await earnedToday(ben, 100);
    expect(await reportPoints(ben)).toBe(0);
    expect(await confirmed(ben, await addSighting({ userId: ana.id }))).toEqual({ confirmations: 1, points: 0 });
  });

  it('still counts what was earned on sightings hidden since', async () => {
    const [ana, ben] = [await student('Ana'), await student('Ben')];
    await earnedToday(ben, 100);
    await env.DB.prepare('UPDATE sightings SET hidden = 1').run();
    expect(await reportPoints(ben)).toBe(0);
    expect(await confirmed(ben, await addSighting({ userId: ana.id }))).toMatchObject({ points: 0 });
  });
});

describe('the bonus for a backed up sighting', () => {
  it('pays the reporter 5 at the second confirmation, and not at the first or third', async () => {
    const [ana, ben, cara, dan] = [await student('Ana'), await student('Ben'), await student('Cara'), await student('Dan')];
    const id = await addSighting({ userId: ana.id });
    const totals: number[] = [];
    for (const who of [ben, cara, dan]) {
      // The answer never mentions the bonus.
      expect(Object.keys(await confirmed(who, id)).sort()).toEqual(['confirmations', 'points']);
      totals.push((await me(ana)).points);
    }
    expect(totals).toEqual([10, 15, 15]);
    expect((await me(ana)).recent[0]).toMatchObject({ points: 10, confirmations: 3, bonus: 5 });
  });

  it('pays once when the second and third arrive together', async () => {
    const [ana, ben, cara, dan] = [await student('Ana'), await student('Ben'), await student('Cara'), await student('Dan')];
    const id = await addSighting({ userId: ana.id });
    await confirmed(ben, id);
    await Promise.all([confirmed(cara, id), confirmed(dan, id)]);
    expect(await me(ana)).toMatchObject({ points: 15, today: { points: 15, confirmPoints: 0 }, recent: [{ confirmations: 3, bonus: 5 }] });
  });

  it('is cut to what the reporter has left that day, and is not made up later', async () => {
    const [ana, ben, cara, dan] = [await student('Ana'), await student('Ben'), await student('Cara'), await student('Dan')];
    const cut = await addSighting({ userId: ana.id, points: 97 });
    const none = await addSighting({ userId: ana.id, points: 0 });
    for (const who of [ben, cara]) await confirmed(who, cut);
    for (const who of [ben, cara]) await confirmed(who, none);
    expect((await me(ana)).today.points).toBe(100);
    at(MIDNIGHT + DAY);
    await env.DB.prepare('UPDATE sightings SET seen_at = ?').bind(MIDNIGHT + DAY).run();
    await confirmed(dan, none);
    expect((await me(ana)).points).toBe(100);
  });

  it('stops at the limit when two sightings are backed up at the same time', async () => {
    const [ana, ben, cara, dan] = [await student('Ana'), await student('Ben'), await student('Cara'), await student('Dan')];
    const ids = [await addSighting({ userId: ana.id, points: 97 }), await addSighting({ userId: ana.id, points: 0 })] as const;
    for (const id of ids) await confirmed(ben, id);
    await Promise.all([confirmed(cara, ids[0]), confirmed(dan, ids[1])]);
    const body = await me(ana);
    expect(body.today.points).toBe(100);
    expect(body.recent.map((r) => r.bonus).sort()).toEqual([0, 3]);
  });

  it('pays nobody for a sighting from a device', async () => {
    const [ben, cara] = [await student('Ben'), await student('Cara')];
    await env.DB.prepare(
      "INSERT INTO sightings (id, source, vehicle_id, stop_id, seen_at, received_at) VALUES ('tracker', 'device', 1, 1, ?1, ?1)",
    ).bind(NOON).run();
    expect(await confirmed(ben, 'tracker')).toEqual({ confirmations: 1, points: 2 });
    expect(await confirmed(cara, 'tracker')).toEqual({ confirmations: 2, points: 2 });
    expect(await env.DB.prepare('SELECT SUM(author_points) AS n FROM confirmations').first('n')).toBe(0);
  });
});

describe('hiding a sighting', () => {
  it("takes away the report's points, the bonus and the confirmers' points until it is shown again", async () => {
    const [ana, ben, cara, admin] = [await student('Ana'), await student('Ben'), await student('Cara'), await asAdmin()];
    const id = await addSighting({ userId: ana.id });
    await confirmed(ben, id);
    await confirmed(cara, id);
    const hide = (hidden: boolean) => call(`/api/admin/sightings/${id}`, { method: 'PATCH', cookie: admin.cookie, body: { hidden } });
    const shown = [await me(ana), await me(ben)];
    expect(shown).toMatchObject([{ points: 15, reportCount: 1 }, { points: 2 }]);

    expect((await hide(true)).status).toBe(200);
    expect(await me(ana)).toMatchObject({
      points: 0, reportCount: 0, today: { points: 15 }, recent: [{ hidden: true, points: 0, bonus: 0, confirmations: 2 }],
    });
    expect(await me(ben)).toMatchObject({ points: 0, today: { points: 2, confirmPoints: 2, lastPaidConfirmAt: NOON } });

    await hide(false);
    expect([await me(ana), await me(ben)]).toEqual(shown);
  });
});

describe('which day points belong to', () => {
  it('uses the day of the confirmation for it and its bonus, and the day seen for a report', async () => {
    const [ana, ben, cara] = [await student('Ana'), await student('Ben'), await student('Cara')];
    // Seen at 23:50, confirmed just before and just after midnight.
    const id = await addSighting({ userId: ana.id, seenAt: MIDNIGHT - 10 * MIN });
    at(MIDNIGHT - 1);
    await confirmed(ben, id);
    at(MIDNIGHT);
    await confirmed(cara, id);
    expect((await me(ana)).today.points).toBe(5);
    expect((await me(ben)).today).toMatchObject({ points: 0, confirmPoints: 0 });
    expect((await me(cara)).today).toMatchObject({ points: 2, confirmPoints: 2 });
  });

  it("holds a late report to yesterday's limit, not today's", async () => {
    const [ana, ben] = [await student('Ana'), await student('Ben')];
    at(MIDNIGHT + HOUR);
    const theirs = await addSighting({ userId: ana.id, seenAt: MIDNIGHT - 5 * HOUR });
    await addSighting({ userId: ben.id, seenAt: MIDNIGHT - 5 * HOUR, points: 95 });
    await addConfirmation({ sightingId: theirs, userId: ben.id, createdAt: MIDNIGHT - 5 * HOUR, points: 2 });
    expect(await reportPoints(ben, 2 * HOUR)).toBe(3);
    expect((await me(ben)).today.points).toBe(0);
    expect(await reportPoints(ben)).toBe(10);
  });

  it('does not hold a late report for yesterday to what was earned today', async () => {
    const [ana, ben] = [await student('Ana'), await student('Ben')];
    at(MIDNIGHT + HOUR);
    // Exactly 10 left yesterday, so anything counted from today would cut the award.
    await addSighting({ userId: ben.id, seenAt: MIDNIGHT - 5 * HOUR, points: 90 });
    const today = MIDNIGHT + 30 * MIN;
    const own = await addSighting({ userId: ben.id, seenAt: today });
    await addConfirmation({ sightingId: own, userId: ana.id, createdAt: today, authorPoints: 5 });
    const theirs = await addSighting({ userId: ana.id, seenAt: today });
    await addConfirmation({ sightingId: theirs, userId: ben.id, createdAt: today, points: 2 });
    expect(await reportPoints(ben, 2 * HOUR)).toBe(10);
    expect((await me(ben)).today.points).toBe(17);
  });

  it('leaves a bonus paid at 23:55 out of the next day', async () => {
    const [ana, ben, cara] = [await student('Ana'), await student('Ben'), await student('Cara')];
    at(MIDNIGHT - 5 * MIN);
    const id = await addSighting({ userId: ana.id, seenAt: MIDNIGHT - 10 * MIN });
    await confirmed(ben, id);
    await confirmed(cara, id);
    expect((await me(ana)).today.points).toBe(15);
    at(MIDNIGHT);
    expect(await me(ana)).toMatchObject({ points: 15, today: { points: 0 } });
  });
});

describe('GET /leaderboard with points from confirming', () => {
  const board = (who: Student) => get<{ leaders: Record<string, unknown>[] }>('/api/leaderboard', who.cookie);

  it("does not change with today's confirmations, nor with a bonus on yesterday's sighting, until tomorrow", async () => {
    const [ana, ben, cara] = [await student('Ana'), await student('Ben'), await student('Cara')];
    at(MIDNIGHT + 5 * MIN);
    const id = await addSighting({ userId: ana.id, seenAt: MIDNIGHT - 5 * MIN });
    const before = [await board(ana), await board(ben), await board(cara)];
    expect(before[0]!.leaders).toEqual([{ rank: 1, name: 'Ana S.', level: 1, isYou: true, points: 10 }]);
    await confirmed(ben, id);
    await confirmed(cara, id);
    expect((await me(ana)).points).toBe(15);
    expect([await board(ana), await board(ben), await board(cara)]).toEqual(before);

    at(MIDNIGHT + DAY);
    expect((await board(ana)).leaders).toEqual([
      { rank: 1, name: 'Ana S.', level: 1, isYou: true, points: 15 },
      { rank: 2, name: 'Ben S.', level: 1, isYou: false },
      { rank: 3, name: 'Cara S.', level: 1, isYou: false },
    ]);
    expect((await board(ben)).leaders[1]).toEqual({ rank: 2, name: 'Ben S.', level: 1, isYou: true, points: 2 });
    await setHidden(id, true);
    expect((await board(ana)).leaders).toEqual([]);
  });

  it('does not change when a jeep seen before midnight is reported after it, until the next day', async () => {
    const [ana, ben] = [await student('Ana'), await student('Ben')];
    await addSighting({ userId: ana.id, seenAt: MIDNIGHT - 5 * HOUR });
    at(MIDNIGHT + MIN);
    const before = await board(ana);
    expect(before.leaders).toHaveLength(1);
    expect(await reportPoints(ben, 3 * MIN)).toBe(10);
    expect(await board(ana)).toEqual(before);
    at(MIDNIGHT + DAY);
    expect((await board(ben)).leaders[1]).toEqual({ rank: 2, name: 'Ben S.', level: 1, isYou: true, points: 10 });
  });

  it('adds reports, confirmations and bonuses together, and orders by exact points within a level', async () => {
    const [ana, ben, cara] = [await student('Ana'), await student('Ben'), await student('Cara')];
    const yesterday = NOON - DAY;
    await addSighting({ userId: ana.id, seenAt: yesterday, points: 104 });
    const bens = await addSighting({ userId: ben.id, seenAt: yesterday, points: 100 });
    await addConfirmation({ sightingId: bens, userId: cara.id, createdAt: yesterday, points: 2, authorPoints: 5 });
    expect((await board(ben)).leaders).toEqual([
      { rank: 1, name: 'Ben S.', level: 2, isYou: true, points: 105 },
      { rank: 2, name: 'Ana S.', level: 2, isYou: false },
      { rank: 3, name: 'Cara S.', level: 1, isYou: false },
    ]);
  });
});

describe('GET /me for rewards', () => {
  it('lists the sightings you confirmed that are not old yet, paid or not', async () => {
    const [ana, ben, cara] = [await student('Ana'), await student('Ben'), await student('Cara')];
    const old = await addSighting({ userId: ana.id, seenAt: NOON - 30 * MIN });
    const fresh = await addSighting({ userId: ana.id, seenAt: NOON - 29 * MIN });
    const notYours = await addSighting({ userId: ana.id });
    await confirmed(ben, old);
    await confirmed(ben, fresh);
    await confirmed(cara, notYours);
    expect((await me(ben)).confirmed.sort()).toEqual([old, fresh].sort());
    at(NOON + 1);
    expect((await me(ben)).confirmed).toEqual([fresh]);
  });

  it('starts a new student at nothing, with all six badges in order', async () => {
    const body = await me(await student('Ana'));
    expect(body).toMatchObject({
      points: 0, level: 1, reportCount: 0, serverTime: NOON, confirmed: [],
      today: { points: 0, confirmPoints: 0, lastPaidConfirmAt: null },
    });
    expect(body.badges).toEqual(BADGES.map(({ id, need }) => ({ id, have: 0, need })));
  });

  it('shows confirmations and the bonus on each recent report, apart from its own points', async () => {
    const [ana, ben] = [await student('Ana'), await student('Ben')];
    const backed = await addSighting({ userId: ana.id, seenAt: NOON - HOUR });
    const plain = await addSighting({ userId: ana.id });
    await addConfirmation({ sightingId: backed, userId: ben.id, createdAt: NOON - HOUR, authorPoints: 5 });
    expect((await me(ana)).recent).toMatchObject([
      { id: plain, points: 10, confirmations: 0, bonus: 0 },
      { id: backed, points: 10, confirmations: 1, bonus: 5 },
    ]);
  });
});

describe('badges', () => {
  const have = async (who: Student, id: string) => (await me(who)).badges.find((b) => b.id === id)?.have;

  it('counts reports for first and regular, and never more than needed', async () => {
    const ana = await student('Ana');
    await addSighting({ userId: ana.id, hidden: 1 });
    expect([await have(ana, 'first'), await have(ana, 'regular')]).toEqual([0, 0]);
    await addSighting({ userId: ana.id });
    expect([await have(ana, 'first'), await have(ana, 'regular')]).toEqual([1, 1]);
    for (let i = 0; i < 23; i++) await addSighting({ userId: ana.id });
    expect([await have(ana, 'first'), await have(ana, 'regular')]).toEqual([1, 24]);
    await addSighting({ userId: ana.id });
    expect(await have(ana, 'regular')).toBe(25);
    await addSighting({ userId: ana.id });
    expect((await me(ana)).badges.filter((b) => b.have > b.need)).toEqual([]);
  });

  it('counts different stops for loop', async () => {
    const ana = await student('Ana');
    for (const stopId of [1, 1, 2, 3, 4, 5, 6, 7]) await addSighting({ userId: ana.id, stopId });
    await addSighting({ userId: ana.id, stopId: 8, hidden: 1 });
    expect(await have(ana, 'loop')).toBe(7);
    await addSighting({ userId: ana.id, stopId: 8 });
    expect(await have(ana, 'loop')).toBe(8);
  });

  it.each([
    ['03:59:59.999', 4 * HOUR - 1, 0],
    ['04:00', 4 * HOUR, 1],
    ['06:59:59.999', 7 * HOUR - 1, 1],
    ['07:00', 7 * HOUR, 0],
  ])('counts a report seen at %s Manila time for early: %#', async (_, sinceMidnight, expected) => {
    const ana = await student('Ana');
    await addSighting({ userId: ana.id, seenAt: MIDNIGHT + sinceMidnight });
    expect(await have(ana, 'early')).toBe(expected);
  });

  it('does not count a hidden report for early', async () => {
    const ana = await student('Ana');
    await addSighting({ userId: ana.id, seenAt: MIDNIGHT + 5 * HOUR, hidden: 1 });
    expect(await have(ana, 'early')).toBe(0);
  });

  it('counts own sightings with 2 confirmations or more for backed, whether or not they paid', async () => {
    const [ana, ben, cara, dan] = [await student('Ana'), await student('Ben'), await student('Cara'), await student('Dan')];
    const sighting = async (confirmers: Student[], hidden: 0 | 1 = 0) => {
      const sightingId = await addSighting({ userId: ana.id, hidden });
      for (const { id: userId } of confirmers) await addConfirmation({ sightingId, userId });
    };
    await sighting([ben, cara], 1);
    await sighting([ben]);
    for (let i = 0; i < 3; i++) await sighting([ben, cara]);
    await sighting([ben, cara, dan]);
    expect(await have(ana, 'backed')).toBe(4);
    await sighting([ben, cara]);
    expect(await have(ana, 'backed')).toBe(5);
    expect(await have(ben, 'backed')).toBe(0);
  });

  it('counts confirmations that earned points for eyes', async () => {
    const [ana, ben] = [await student('Ana'), await student('Ben')];
    const confirmation = async (points: number, hidden: 0 | 1 = 0) =>
      addConfirmation({ sightingId: await addSighting({ userId: ana.id, hidden }), userId: ben.id, points });
    for (let i = 0; i < 24; i++) await confirmation(i % 2 ? 2 : 1);
    await confirmation(0);
    await confirmation(2, 1);
    expect(await have(ben, 'eyes')).toBe(24);
    await confirmation(2);
    expect(await have(ben, 'eyes')).toBe(25);
  });
});

it('never puts a student in a public answer', async () => {
  const [ana, ben, cara] = [await student('Ana'), await student('Ben'), await student('Cara')];
  const id = await addSighting({ userId: ana.id });
  const answers = [await (await confirm(ben, id)).text(), await (await confirm(cara, id)).text()];
  for (const path of ['/api/transit', '/api/stops/1/sightings']) {
    const text = await (await call(path)).text();
    expect(text).toContain(id);
    answers.push(text);
  }
  for (const text of answers) {
    for (const secret of [ana.id, ben.id, cara.id, 'Ana', 'Ben', 'Cara', 'Santos', '@', 'oints":5']) expect(text).not.toContain(secret);
  }
});
