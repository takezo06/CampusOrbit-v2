import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { api } from '@/lib/api';
import { db, readSaved, writeSaved } from '@/lib/db';

async function refreshAccount() {
  const account = await api('/me');
  if (account.user) await writeSaved('account', account);
  else await db.saved.delete('account');
  return account;
}

/**
 * The signed-in student, remembered on this phone so losing signal never signs them out.
 * account: null for guests, otherwise { user: { id, name, email, isAdmin }, points, level,
 *          pointsToNextLevel, reportCount, recent: [{ id, plateNumber, stopName, seenAt, points, hidden }] }
 */
export function useAccount() {
  const client = useQueryClient();
  useQuery({ queryKey: ['account'], queryFn: refreshAccount, staleTime: 60_000 });
  const saved = useLiveQuery(async () => (await readSaved('account')) ?? null, []);

  return {
    isLoaded: saved !== undefined,
    account: saved ?? null,
    refresh: () => client.invalidateQueries({ queryKey: ['account'] }),
    /** Needs a connection, because the server must end the session. Throws ApiError when offline. */
    signOut: async () => {
      await api('/auth/sign-out', { method: 'POST', body: {} });
      await db.saved.delete('account');
      client.removeQueries({ queryKey: ['leaderboard'] });
      client.removeQueries({ queryKey: ['admin'] });
    },
  };
}
