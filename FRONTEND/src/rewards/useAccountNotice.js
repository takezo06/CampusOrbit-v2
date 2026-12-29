import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect } from 'react';
import { ACCOUNT_KEY } from '@/account/savedAccount';
import { db, readSaved, writeSaved } from '@/lib/db';
import { hasNews, reportsWithCounts, seenConfirmationsKey, toSeen } from './confirmations';

const readNews = () =>
  db.transaction('r', db.saved, async () => {
    const account = await readSaved(ACCOUNT_KEY);
    if (!account) return null;
    const key = seenConfirmationsKey(account.user.id);
    return { key, reports: reportsWithCounts(account), seen: await readSaved(key) };
  });

/**
 * Whether to put a dot on the link to My account, because others confirmed this student's sightings.
 * My account clears it by saving what it shows.
 */
export function useAccountNotice() {
  const { key, reports, seen } = useLiveQuery(readNews) ?? {};

  // The first time, everything there already is counts as seen.
  useEffect(() => {
    if (reports && !seen) writeSaved(key, toSeen(reports));
  }, [key, reports, seen]);

  return (reports ?? []).some((report) => hasNews(report, seen));
}
