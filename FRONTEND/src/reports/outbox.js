import { COOLDOWN_MS, POINTS_PER_REPORT } from '@shared/rules';
import { signedInUserId } from '@/account/savedAccount';
import { api } from '@/lib/api';
import { db, forgetSaved, readSaved, writeSaved } from '@/lib/db';
import { readRewards, saveAward } from '@/rewards/awards';
import { reportAward } from '@/rewards/totals';

export const SYNC_TAG = 'send-reports';

/** How long a new report is kept back, so the student can undo it before anyone sees it. */
export const UNDO_MS = 8_000;

/** Milliseconds left to undo a report, or 0. More than UNDO_MS means the phone's clock was moved back. */
export function undoLeft({ holdUntil = 0 }) {
  const left = holdUntil - Date.now();
  return left > 0 && left <= UNDO_MS ? left : 0;
}

const lastReportKey = (userId) => `lastReport:${userId}`;

/** Milliseconds until this student can report again, or 0. */
export async function cooldownLeft(userId) {
  const last = (await readSaved(lastReportKey(userId))) ?? 0;
  const elapsed = Date.now() - last;
  // A negative value means the phone's clock was moved back, so the saved time means nothing.
  return elapsed < 0 ? 0 : Math.max(0, COOLDOWN_MS - elapsed);
}

/** A refused report should not make the student wait, unless a newer report started the cooldown. */
async function endCooldown(userId, seenAt) {
  const key = lastReportKey(userId);
  if ((await readSaved(key)) === seenAt) await forgetSaved(key);
}

/** Every report on this phone that the server does not have yet, newest first. */
export const listReports = () => db.outbox.orderBy('seenAt').reverse().toArray();

/** What a report made now will earn. It stays with the report, so that nobody is promised one thing and shown another. */
async function promisedPoints(userId, now) {
  const rewards = await readRewards();
  return rewards?.account.user.id === userId ? reportAward(rewards.account, { ...rewards, now }) : POINTS_PER_REPORT;
}

/** Saves a report on this phone first, so it survives having no signal. It can be undone for holdMs. Returns its id. */
export async function saveReport({ userId, vehicleId, stopId, note = '', holdMs = 0 }) {
  return db.transaction('rw', db.outbox, db.saved, async () => {
    if ((await cooldownLeft(userId)) > 0) throw new Error('Please wait before reporting again.');
    const seenAt = Date.now();
    const points = await promisedPoints(userId, seenAt);
    const report = { id: crypto.randomUUID(), userId, vehicleId, stopId, note: note.trim(), seenAt, holdUntil: seenAt + holdMs, points, state: 'pending', reason: '' };
    await db.outbox.add(report);
    await writeSaved(lastReportKey(userId), seenAt);
    return report.id;
  });
}

/**
 * Takes back a report that is still being kept back, and ends its cooldown. Returns false when it is
 * too late. sendPending only takes reports that can no longer be undone, so the two never meet.
 */
export async function undoReport(id) {
  return db.transaction('rw', db.outbox, db.saved, async () => {
    const report = await db.outbox.get(id);
    if (!report || undoLeft(report) === 0) return false;
    await db.outbox.delete(id);
    await endCooldown(report.userId, report.seenAt);
    return true;
  });
}

export const discardReport = (id) => db.outbox.delete(id);

/** The report leaves the outbox in the same step as its points are saved, so the student's total never dips. */
const acceptReport = ({ id, userId, seenAt }, points) =>
  db.transaction('rw', db.outbox, db.saved, async () => {
    await db.outbox.delete(id);
    await saveAward(userId, { id, kind: 'report', points, seenAt, savedAt: Date.now() });
  });

async function sendPending() {
  const userId = await signedInUserId();
  if (!userId) return { sent: 0, waiting: 0 };

  const reports = await db.outbox.where('userId').equals(userId).sortBy('seenAt');
  const pending = reports.filter((report) => report.state === 'pending');
  const ready = pending.filter((report) => undoLeft(report) === 0);
  let sent = 0;
  let rejected = 0;
  for (const { id, vehicleId, stopId, note, seenAt } of ready) {
    try {
      // userId lets the server refuse it if another student has signed in since this loop started.
      // sentAt lets the server work out the report's age even if this phone's clock is wrong.
      const { points = 0 } = await api('/sightings', { method: 'POST', body: { id, userId, vehicleId, stopId, note, seenAt, sentAt: Date.now() } });
      await acceptReport({ id, userId, seenAt }, points);
      sent += 1;
    } catch (error) {
      if (error.isTemporary || error.status === 401) break;
      await db.outbox.update(id, { state: 'rejected', reason: error.message });
      if (error.code !== 'COOLDOWN') await endCooldown(userId, seenAt);
      rejected += 1;
    }
  }
  return { sent, waiting: pending.length - sent - rejected };
}

/**
 * Sends the signed-in student's saved reports, oldest first, and says how many were sent and how
 * many still wait. Runs in the page and in the service worker, never both at once.
 */
export function sendReports() {
  return navigator.locks ? navigator.locks.request('outbox', sendPending) : sendPending();
}

/** Asks the browser to send later, even with the app closed. iPhones do not support this. */
export async function requestBackgroundSend() {
  const registration = await navigator.serviceWorker?.getRegistration();
  await registration?.sync?.register(SYNC_TAG).catch(() => {});
}
