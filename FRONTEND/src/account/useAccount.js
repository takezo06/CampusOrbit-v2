import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { forgetSaved, writeSaved } from '@/lib/db';
import { queryKeys } from '@/lib/queryKeys';
import { useSaved } from '@/lib/useSaved';

async function refreshAccount() {
  const account = await api('/me');
  if (account.user) await writeSaved('account', account);
  else await forgetSaved('account');
  return account;
}

/**
 * The signed-in student, remembered on this phone so losing signal never signs them out.
 * account: null for guests, otherwise { user: { id, name, email, isAdmin }, points, level,
 *          pointsToNextLevel, reportCount, recent: [{ id, plateNumber, stopName, seenAt, points, hidden }] }
 */
export function useAccount() {
  const client = useQueryClient();
  useQuery({ queryKey: queryKeys.account, queryFn: refreshAccount, staleTime: 60_000 });
  const saved = useSaved('account');

  return {
    isLoaded: saved !== undefined,
    account: saved ?? null,
    /** Resolves once the account is saved on the phone, so the next page opens signed in. */
    signIn: async (path, body) => {
      await api(path, { method: 'POST', body });
      await client.invalidateQueries({ queryKey: queryKeys.account });
    },
    /** Needs a connection, because the server must end the session. Throws ApiError when offline. */
    signOut: async () => {
      await api('/auth/sign-out', { method: 'POST' });
      await forgetSaved('account');
      client.removeQueries({ queryKey: queryKeys.private });
    },
  };
}
