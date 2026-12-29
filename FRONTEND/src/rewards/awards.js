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
 *   pendingIn: for a confirmation shown at the tap, the page load that is waiting for the server's answer
 */
const awardsKey = (userId) => `awards:${userId}`;

/** Different after every reload, and in every tab. */
const PAGE_LOAD = `${Date.now()}-${Math.random()}`;

const readAwards = async (userId) => (await readSaved(awardsKey(userId))) ?? [];

/** False once a pending one can have no answer, or when the phone's clock was moved back and its age means nothing. */
function mayStillBeAnswered({ savedAt }) {
  const age = Date.now() - savedAt;
  return age >= 0 && age < REQUEST_TIMEOUT_MS + 5000;
}

/** Changes the list in one step, so the page and the service worker cannot overwrite each other. */
const changeAwards = (userId, change) =>
  db.transaction('rw', db.saved, async () => {
    const awards = (await readAwards(userId)).filter((award) => !award.pendingIn || mayStillBeAnswered(award));
    await writeSaved(awardsKey(userId), change(awards));
  });

/** Adds an accepted award, in place of whatever was there for the same sighting. */
export const saveAward = (userId, award) => changeAwards(userId, (awards) => [...awards.filter(({ id }) => id !== award.id), award]);

/** Another tab may be waiting for the same sighting, or already have its answer. Both stay as they are. */
const savePending = (userId, award) =>
  changeAwards(userId, (awards) => {
    const isAccepted = awards.some(({ id, pendingIn }) => id === award.id && !pendingIn);
    return isAccepted ? awards : [...awards, { ...award, pendingIn: PAGE_LOAD }];
  });

const dropPending = (userId, sightingId) =>
  changeAwards(userId, (awards) => awards.filter(({ id, pendingIn }) => id !== sightingId || pendingIn !== PAGE_LOAD));

/**
 * Call when an account is saved whose request started at startedAt: it includes every award from before that.
 * An award from the future means that the phone's clock was moved back, and would otherwise stay for ever.
 */
export const dropCountedAwards = (userId, startedAt) =>
  changeAwards(userId, (awards) => awards.filter((award) => award.pendingIn || (award.savedAt >= startedAt && award.savedAt <= Date.now())));

/**
 * Everything that decides a student's points, read at one moment, or null for guests. Without what other page loads
 * wait for: after a reload nothing would take it back if it failed, and the account tells when it did not.
 */
export const readRewards = () =>
  db.transaction('r', db.saved, db.outbox, async () => {
    const account = await readSaved(ACCOUNT_KEY);
    if (!account) return null;
    const reports = await db.outbox.where('userId').equals(account.user.id).toArray();
    return {
      account,
      awards: (await readAwards(account.user.id)).filter(({ pendingIn }) => !pendingIn || pendingIn === PAGE_LOAD),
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
  await savePending(userId, { ...award, points, confirmations: (await savedConfirmations(sightingId)) + 1, savedAt: Date.now() });
  try {
    const answer = await api(`/sightings/${encodeURIComponent(sightingId)}/confirm`, { method: 'POST' });
    const paid = { points: answer.points ?? 0, confirmations: answer.confirmations };
    await saveAward(userId, { ...award, ...paid, savedAt: Date.now() });
    return paid;
  } catch (error) {
    await dropPending(userId, sightingId);
    throw error;
  }
}
