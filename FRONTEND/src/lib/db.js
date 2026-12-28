import Dexie from 'dexie';

/**
 * Everything the app remembers without a connection.
 *
 * saved:  { key, value } where key is 'transit', 'usualTimes', 'account' or `lastReport:<userId>`
 * outbox: { id, userId, vehicleId, stopId, note, seenAt, state: 'pending' | 'rejected', reason }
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
