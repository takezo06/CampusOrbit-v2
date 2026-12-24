import { forgetSaved, readSaved, writeSaved } from '@/lib/db';

/** The signed-in account as saved on this phone. Without React, because the service worker needs it too. */
export const ACCOUNT_KEY = 'account';

export const saveAccount = (account) => writeSaved(ACCOUNT_KEY, account);
export const forgetAccount = () => forgetSaved(ACCOUNT_KEY);

/** The signed-in student's id, or undefined for guests. */
export const signedInUserId = async () => (await readSaved(ACCOUNT_KEY))?.user.id;
