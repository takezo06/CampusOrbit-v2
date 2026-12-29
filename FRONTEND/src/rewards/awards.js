import { REQUEST_TIMEOUT_MS } from '@shared/rules';
import { ACCOUNT_KEY } from '@/account/savedAccount';
import { api } from '@/lib/api';
import { db, readSaved, writeSaved } from '@/lib/db';

/*
 * Points that the server has paid and the saved account may not include yet, so that totals never dip in between.
 * Without React, because the service worker needs it too.
 *
 * award: { id: the sighting's, kind: 'report' | 'confirm', points, savedAt }
 *   seenAt: for reports, when the jeep was seen
 *   confirmations: for confirmations, how many students have confirmed it, with this one
 *   isPending: a confirmation shown at the tap, before the server has answered
 */
const awardsKey = (userId) => `awards:${userId}`;

/** False once a pending one can no longer get an answer, because the app was closed. */
const canStillCount = (award) => !award.isPending || Date.now() - award.savedAt < REQUEST_TIMEOUT_MS + 5000;

const readAwards = async (userId) => ((await readSaved(awardsKey(userId))) ?? []).filter(canStillCount);

/** Changes the list in one step, so the page and the service worker cannot overwrite each other. */
const changeAwards = (userId, change) =>
  db.transaction('rw', db.saved, async () => writeSaved(awardsKey(userId), change(await readAwards(userId))));

const without = (id) => (awards) => awards.filter((award) => award.id !== id);

/** Adds an award, or replaces the one for the same sighting. */
export const saveAward = (userId, award) => changeAwards(userId, (awards) => [...without(award.id)(awards), award]);

/**
 * Call when an account is saved whose request started at startedAt: it includes every award from before that.
 * An award from the future means that the phone's clock was moved back, and would otherwise stay for ever.
 */
export const dropCountedAwards = (userId, startedAt) =>
  changeAwards(userId, (awards) => awards.filter((award) => award.isPending || (award.savedAt >= startedAt && award.savedAt <= Date.now())));

/** Everything that decides a student's points, read at one moment, or null for guests. */
export const readRewards = () =>
  db.transaction('r', db.saved, db.outbox, async () => {
    const account = await readSaved(ACCOUNT_KEY);
    if (!account) return null;
    const reports = await db.outbox.where('userId').equals(account.user.id).toArray();
    return {
      account,
      awards: await readAwards(account.user.id),
      waiting: reports.filter((report) => report.state === 'pending'),
    };
  });

async function savedConfirmations(sightingId) {
  const vehicles = (await readSaved('transit'))?.vehicles ?? [];
  return vehicles.flatMap(({ sightings }) => sightings).find(({ id }) => id === sightingId)?.confirmations ?? 0;
}

/** Confirms a sighting. points: what the student was shown at the tap. Counts at once, and is taken back when it fails. */
export async function confirmSighting({ userId, sightingId, points }) {
  const award = { id: sightingId, kind: 'confirm' };
  await saveAward(userId, {
    ...award, points, confirmations: (await savedConfirmations(sightingId)) + 1, isPending: true, savedAt: Date.now(),
  });
  try {
    const answer = await api(`/sightings/${encodeURIComponent(sightingId)}/confirm`, { method: 'POST' });
    const paid = { points: answer.points ?? 0, confirmations: answer.confirmations };
    await saveAward(userId, { ...award, ...paid, savedAt: Date.now() });
    return paid;
  } catch (error) {
    await changeAwards(userId, without(sightingId));
    throw error;
  }
}
