import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { useSaved } from '@/lib/useSaved';
import { ACCOUNT_KEY, forgetAccount, saveAccount } from './savedAccount';

async function refreshAccount({ signal }) {
  const account = await api('/me');
  // Signing in or out cancels the request, because its answer may be about the previous student.
  signal.throwIfAborted();
  if (account.user) await saveAccount(account);
  else await forgetAccount();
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
  const saved = useSaved(ACCOUNT_KEY);

  return {
    isLoaded: saved !== undefined,
    account: saved ?? null,
    /** Resolves once the account is saved on the phone, so the next page opens signed in. */
    signIn: async (path, body) => {
      await api(path, { method: 'POST', body });
      await client.cancelQueries({ queryKey: queryKeys.account });
      await client.invalidateQueries({ queryKey: queryKeys.account });
    },
    /** Needs a connection, because the server must end the session. Throws ApiError when offline. */
    signOut: async () => {
      await api('/auth/sign-out', { method: 'POST' });
      await client.cancelQueries({ queryKey: queryKeys.account });
      await forgetAccount();
      client.removeQueries({ queryKey: queryKeys.private });
    },
  };
}
