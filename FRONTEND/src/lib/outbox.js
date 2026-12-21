import { api } from './api';
import { db, readSaved, writeSaved } from './db';

export const COOLDOWN_MS = 5 * 60_000;
export const SYNC_TAG = 'send-reports';

/** Milliseconds until this student can report again, or 0. */
export async function cooldownLeft(userId) {
  const last = (await readSaved(`lastReport:${userId}`)) ?? 0;
  const elapsed = Date.now() - last;
  // A negative value means the phone's clock was moved back, so the saved time means nothing.
  return elapsed < 0 ? 0 : Math.max(0, COOLDOWN_MS - elapsed);
}

/** Saves a report on this phone first, so it survives having no signal. Returns its id. */
export async function saveReport({ userId, vehicleId, stopId, note = '' }) {
  return db.transaction('rw', db.outbox, db.saved, async () => {
    if ((await cooldownLeft(userId)) > 0) throw new Error('Please wait before reporting again.');
    const seenAt = Date.now();
    const report = { id: crypto.randomUUID(), userId, vehicleId, stopId, note: note.trim(), seenAt, state: 'pending', reason: '' };
    await db.outbox.add(report);
    await writeSaved(`lastReport:${userId}`, seenAt);
    return report.id;
  });
}

export const discardReport = (id) => db.outbox.delete(id);

/** A refused report should not make the student wait, unless a newer report started the cooldown. */
async function endCooldown(userId, seenAt) {
  const key = `lastReport:${userId}`;
  if ((await readSaved(key)) === seenAt) await db.saved.delete(key);
}

async function sendPending() {
  const result = { sent: 0, rejected: 0 };
  const account = await readSaved('account');
  if (!account) return result;

  const reports = await db.outbox.where('userId').equals(account.user.id).sortBy('seenAt');
  for (const { id, vehicleId, stopId, note, seenAt } of reports.filter((r) => r.state === 'pending')) {
    try {
      // sentAt lets the server work out the report's age even if this phone's clock is wrong.
      await api('/sightings', { method: 'POST', body: { id, vehicleId, stopId, note, seenAt, sentAt: Date.now() } });
      await db.outbox.delete(id);
      result.sent += 1;
    } catch (error) {
      if (error.isTemporary || error.status === 401) break;
      await db.outbox.update(id, { state: 'rejected', reason: error.message });
      if (error.code !== 'COOLDOWN') await endCooldown(account.user.id, seenAt);
      result.rejected += 1;
    }
  }
  return result;
}

/** Sends saved reports, oldest first. Runs in the page and in the service worker, never both at once. */
export function sendReports() {
  return navigator.locks ? navigator.locks.request('outbox', sendPending) : sendPending();
}

/** Asks the browser to send later, even with the app closed. iPhones do not support this. */
export async function requestBackgroundSend() {
  const registration = await navigator.serviceWorker?.getRegistration();
  await registration?.sync?.register(SYNC_TAG).catch(() => {});
}
