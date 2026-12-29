import { describe, expect, it } from 'vitest';
import { oldStudent, savedReport, student } from '@/test/fixtures';
import { confirmAward, reportAward, totals } from './totals';

const manila = (day, time) => Date.parse(`2027-01-${day}T${time}+08:00`);
const NOON = manila('12', '12:00:00');
const MINUTE = 60_000;

/** An account saved at noon, with what it earned that day. */
const account = ({ today, ...extra } = {}) => ({
  ...student, serverTime: NOON, ...extra, today: { points: 0, confirmPoints: 0, lastPaidConfirmAt: null, ...today },
});
const report = (extra) => savedReport({ seenAt: NOON, ...extra });
const award = (extra) => ({ id: 'a', kind: 'report', points: 10, savedAt: NOON, seenAt: NOON, ...extra });
const confirmed = (extra) => ({ id: 'c', kind: 'confirm', points: 2, savedAt: NOON, ...extra });
const nothing = { waiting: [], awards: [], now: NOON };

describe('points for reports', () => {
  it('adds 10 for a waiting report', () => {
    expect(totals(account(), { ...nothing, waiting: [report()] })).toMatchObject({ points: 40, level: 1, pointsToNextLevel: 60, today: { points: 10 } });
  });

  it.each([[94, 6], [100, 0]])('after %i points today adds only %i', (points, added) => {
    const saved = account({ today: { points } });
    expect(reportAward(saved, nothing)).toBe(added);
    expect(totals(saved, { ...nothing, waiting: [report()] })).toMatchObject({ points: 30 + added, today: { points: 100 } });
  });

  it("does not let yesterday's points use up today's limit", () => {
    const saved = account({ today: { points: 100 } });
    const now = manila('13', '07:00:00');
    expect(reportAward(saved, { ...nothing, now })).toBe(10);
    expect(totals(saved, { ...nothing, now, waiting: [report({ seenAt: now })] })).toMatchObject({ points: 40, today: { points: 10 } });
  });

  it('counts a report from before midnight towards the day the jeep was seen', () => {
    const saved = account({ today: { points: 94 } });
    const now = manila('13', '07:00:00');
    expect(totals(saved, { ...nothing, now, waiting: [report()] })).toMatchObject({ points: 36, today: { points: 0 } });
  });

  it('never adds more than was promised when the report was made', () => {
    const now = manila('13', '07:00:00');
    const saved = account({ serverTime: now });
    expect(totals(saved, { ...nothing, now, waiting: [report({ points: 6 })] }).points).toBe(36);
  });

  it('counts a report once when it was accepted but its answer was lost', () => {
    const recent = [{ id: 'w', points: 10 }];
    expect(totals(account({ recent, today: { points: 10 } }), { ...nothing, waiting: [report()] })).toMatchObject({ points: 30, today: { points: 10 } });
  });

  it('counts an accepted report once when the account already has it', () => {
    const recent = [{ id: 'a', points: 10 }];
    expect(totals(account({ recent }), { ...nothing, awards: [award()] }).points).toBe(30);
  });

  it('goes to the next level at 100', () => {
    expect(totals(account({ points: 95 }), { ...nothing, waiting: [report()] })).toMatchObject({ points: 105, level: 2, pointsToNextLevel: 95 });
  });
});

describe('points for confirming', () => {
  it('counts a paid confirmation until the account has it', () => {
    const awards = [confirmed()];
    expect(totals(account(), { ...nothing, awards })).toMatchObject({ points: 32, today: { points: 2, confirmPoints: 2, lastPaidConfirmAt: NOON } });
    expect(totals(account({ confirmed: ['c'] }), { ...nothing, awards }).points).toBe(30);
  });

  it.each([
    ['nothing earned yet', {}, 2],
    ['20 from confirming', { points: 20, confirmPoints: 20 }, 0],
    ['19 from confirming', { points: 19, confirmPoints: 19 }, 1],
    ['100 from everything', { points: 100 }, 0],
    ['99 from everything', { points: 99 }, 1],
    ['a paid one 4 minutes ago', { lastPaidConfirmAt: NOON - 4 * MINUTE }, 0],
    ['a paid one 5 minutes ago', { lastPaidConfirmAt: NOON - 5 * MINUTE }, 2],
  ])('with %s promises the right points', (_name, today, points) => {
    expect(confirmAward(account({ today }), nothing)).toBe(points);
  });

  it('makes the next one wait after one that the account does not have yet, but only if it was paid', () => {
    const now = NOON + MINUTE;
    expect(confirmAward(account(), { ...nothing, now, awards: [confirmed()] })).toBe(0);
    expect(confirmAward(account(), { ...nothing, now, awards: [confirmed({ points: 0 })] })).toBe(2);
  });

  it('keeps the wait of 5 minutes past midnight, but not the limits', () => {
    const lastPaidConfirmAt = manila('12', '23:58:00');
    const saved = account({ serverTime: lastPaidConfirmAt, today: { points: 100, confirmPoints: 20, lastPaidConfirmAt } });
    expect(confirmAward(saved, { ...nothing, now: manila('13', '00:01:00') })).toBe(0);
    expect(confirmAward(saved, { ...nothing, now: manila('13', '00:03:00') })).toBe(2);
  });

  it("uses the server's clock when the phone's is wrong", () => {
    // The phone is 12 hours behind, so it still thinks it is yesterday.
    const clockOffset = 12 * 60 * MINUTE;
    const saved = account({ clockOffset, today: { points: 100, lastPaidConfirmAt: NOON - MINUTE } });
    expect(reportAward(saved, { ...nothing, now: NOON - clockOffset })).toBe(0);
    expect(confirmAward(account({ clockOffset, today: { lastPaidConfirmAt: NOON - MINUTE } }), { ...nothing, now: NOON - clockOffset })).toBe(0);
  });
});

it('works with an account saved before these rewards', () => {
  expect(totals(oldStudent, { ...nothing, waiting: [report()], awards: [confirmed()] })).toMatchObject({ points: 42, today: { points: 12, confirmPoints: 2 } });
  expect(totals({ user: { id: 'u1' } }, nothing)).toMatchObject({ points: 0, level: 1, pointsToNextLevel: 100 });
});
