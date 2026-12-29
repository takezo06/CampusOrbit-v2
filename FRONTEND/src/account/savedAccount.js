import { db, forgetSaved, readSaved, writeSaved } from '@/lib/db';

/** The signed-in account as saved on this phone. Without React, because the service worker needs it too. */
export const ACCOUNT_KEY = 'account';

export const saveAccount = (account) => writeSaved(ACCOUNT_KEY, account);
export const forgetAccount = () => forgetSaved(ACCOUNT_KEY);

/** Everything this phone keeps about one student, with reports that were never sent. */
export const forgetStudent = (userId) =>
  db.transaction('rw', db.saved, db.outbox, async () => {
    await db.outbox.where('userId').equals(userId).delete();
    await db.saved.filter(({ key }) => key === ACCOUNT_KEY || key.endsWith(`:${userId}`)).delete();
  });

/** The signed-in student's id, or undefined for guests. */
export const signedInUserId = async () => (await readSaved(ACCOUNT_KEY))?.user.id;
