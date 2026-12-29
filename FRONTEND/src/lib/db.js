import Dexie from 'dexie';

/**
 * Everything the app remembers without a connection.
 *
 * saved:  { key, value } where key is 'transit', 'account' (with clockOffset, server time minus phone time),
 *         'tourSeen' or one of these for each student:
 *         - `lastReport:<userId>`: phone time in ms
 *         - `awards:<userId>`: points not yet in the saved account, as
 *           [{ id, kind: 'report' | 'confirm', points, savedAt, seenAt?, confirmations?, pendingIn? }].
 *           pendingIn names the page load that is still waiting for the server's answer
 *         - `celebrated:<userId>`: the highest level celebrated
 *         - `seenConfirmations:<userId>`: { [sightingId]: confirmations } as My account last showed them
 *         - `seenRewards:<userId>`: { points, badges? } as My account last showed them
 * outbox: { id, userId, vehicleId, stopId, note, seenAt, holdUntil?, state: 'pending' | 'rejected', reason, points? }
 *         where points is what the report was promised
 *
 * After an update, new code first reads what the old version saved. So keep these shapes readable,
 * or add a Dexie version that converts them.
 */
export const db = new Dexie('campusorbit');
db.version(1).stores({ saved: 'key', outbox: 'id, userId, seenAt' });

export async function readSaved(key) {
  return (await db.saved.get(key))?.value;
}

export function writeSaved(key, value) {
  return db.saved.put({ key, value });
}

export function forgetSaved(key) {
  return db.saved.delete(key);
}
