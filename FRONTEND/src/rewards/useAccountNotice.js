import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { ACCOUNT_KEY } from '@/account/savedAccount';
import { db, readSaved, writeSaved } from '@/lib/db';
import { countConfirmations, hasMore, seenConfirmationsKey } from './confirmations';

const readNews = () =>
  db.transaction('r', db.saved, async () => {
    const account = await readSaved(ACCOUNT_KEY);
    if (!account) return null;
    const key = seenConfirmationsKey(account.user.id);
    return { key, counts: countConfirmations(account), seen: await readSaved(key) };
  });

/**
 * Whether to put a dot on the link to My account, because others confirmed this student's sightings.
 * My account clears it by saving what it shows.
 */
export function useAccountNotice() {
  const { key, counts, seen } = useLiveQuery(readNews) ?? {};

  // The first time, everything there already is counts as seen.
  useEffect(() => {
    if (counts && !seen) writeSaved(key, counts);
  }, [key, counts, seen]);

  return Object.keys(counts ?? {}).some((id) => hasMore(counts, seen, id));
}
