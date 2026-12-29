import {
  COOLDOWN_MS, DAILY_CONFIRM_POINTS, DAILY_POINTS_CAP, POINTS_PER_CONFIRM, POINTS_PER_LEVEL, POINTS_PER_REPORT, manilaDayStart,
} from '@shared/rules';

/*
 * Without React, because the service worker needs it too. `phone` is what this phone knows and the saved
 * account does not: { waiting: reports in the outbox, awards: see awards.js, now: the phone's time }
 */

const atLeastZero = (points) => Math.max(0, points);
/** How far the phone's clock is behind the server's. */
const clockOffset = (account) => account.clockOffset ?? 0;

/**
 * A student's points as they should be shown everywhere: the saved account and what it does not include yet.
 * The only place that adds optimistic points. Accounts saved by older versions lack today, confirmed and serverTime.
 */
export function totals(account, { waiting, awards, now }) {
  const dayOf = (phoneTime) => manilaDayStart(phoneTime + clockOffset(account));
  const today = dayOf(now);
  const savedDay = account.today && manilaDayStart(account.serverTime);
  const earned = new Map(account.today ? [[savedDay, account.today.points]] : []); // By day
  const earnedOn = (day) => earned.get(day) ?? 0;

  let points = account.points ?? 0;
  let confirmPoints = savedDay === today ? account.today.confirmPoints : 0;
  // Not only today's, because the wait after it goes on past midnight.
  let lastPaidConfirmAt = account.today?.lastPaidConfirmAt ?? null;

  function add(day, award) {
    points += award;
    earned.set(day, earnedOn(day) + award);
  }

  // An answer that was lost or is only just being saved can leave something in two places.
  const included = new Set([...(account.recent ?? []).map(({ id }) => id), ...(account.confirmed ?? [])]);
  const isNew = ({ id }) => !included.has(id) && included.add(id);

  for (const award of awards.filter(isNew)) {
    // Reports count towards the day the jeep was seen.
    const day = dayOf(award.seenAt ?? award.savedAt);
    add(day, award.points);
    if (award.kind === 'confirm' && award.points > 0) {
      if (day === today) confirmPoints += award.points;
      lastPaidConfirmAt = Math.max(lastPaidConfirmAt ?? 0, award.savedAt + clockOffset(account));
    }
  }
  // Oldest first, as they will be sent.
  for (const report of waiting.filter(isNew).sort((a, b) => a.seenAt - b.seenAt)) {
    const day = dayOf(report.seenAt);
    add(day, atLeastZero(Math.min(report.points ?? POINTS_PER_REPORT, DAILY_POINTS_CAP - earnedOn(day))));
  }

  return {
    points,
    level: Math.floor(points / POINTS_PER_LEVEL) + 1,
    pointsToNextLevel: POINTS_PER_LEVEL - (points % POINTS_PER_LEVEL),
    today: { points: earnedOn(today), confirmPoints, lastPaidConfirmAt },
  };
}

/** What a report made now will earn. */
export const reportAward = (account, phone) =>
  atLeastZero(Math.min(POINTS_PER_REPORT, DAILY_POINTS_CAP - totals(account, phone).today.points));

/** What confirming a sighting now will earn. */
export function confirmAward(account, phone) {
  const { points, confirmPoints, lastPaidConfirmAt } = totals(account, phone).today;
  const mustWait = lastPaidConfirmAt !== null && phone.now + clockOffset(account) - lastPaidConfirmAt < COOLDOWN_MS;
  return mustWait ? 0 : atLeastZero(Math.min(POINTS_PER_CONFIRM, DAILY_CONFIRM_POINTS - confirmPoints, DAILY_POINTS_CAP - points));
}
