import Dexie from 'dexie';

/**
 * Everything the app remembers without a connection.
 *
 * saved:  { key, value } where key is 'transit', 'account', 'tourSeen' or one of these for each student:
 *         `lastReport:<userId>`, `awards:<userId>` (points not yet in the saved account), `celebrated:<userId>`
 *         (the highest level whose scene was shown) and `seenConfirmations:<userId>` (what My account last showed)
 * outbox: { id, userId, vehicleId, stopId, note, seenAt, holdUntil?, state: 'pending' | 'rejected', reason }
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
