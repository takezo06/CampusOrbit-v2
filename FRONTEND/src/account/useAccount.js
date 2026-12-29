import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { db, readSaved } from '@/lib/db';
import { queryKeys } from '@/lib/queryKeys';
import { useSaved } from '@/lib/useSaved';
import { dropCountedAwards } from '@/rewards/awards';
import { ACCOUNT_KEY, forgetAccount, forgetStudent, saveAccount } from './savedAccount';

/**
 * Saves the account and drops the points it now includes, in one step so that no total counts them twice or not at all.
 * Returns the account that is on the phone afterwards. That is another one when a different tab asked later and was
 * answered first: this older answer lacks points that tab has already dropped.
 */
function saveAnswer(account, startedAt) {
  const now = Date.now();
  return db.transaction('rw', db.saved, async () => {
    const saved = await readSaved(ACCOUNT_KEY);
    if (saved?.user.id === account.user.id && saved.serverTime > account.serverTime) return saved;
    const answer = { ...account, clockOffset: (account.serverTime ?? now) - now };
    await saveAccount(answer);
    await dropCountedAwards(account.user.id, startedAt);
    return answer;
  });
}

async function refreshAccount({ signal }) {
  const startedAt = Date.now();
  const account = await api('/me');
  // Signing in or out cancels the request, because its answer may be about the previous student.
  signal.throwIfAborted();
  if (account.user) return saveAnswer(account, startedAt);
  await forgetAccount();
  return account;
}

/**
 * The signed-in student, remembered on this phone so losing signal never signs them out.
 * account: null for guests, otherwise { user: { id, name, email, isAdmin }, points, level,
 *          pointsToNextLevel, reportCount, recent: [{ id, plateNumber, stopName, seenAt, points, hidden, bonus, confirmations }],
 *          today: { points, confirmPoints, lastPaidConfirmAt }, serverTime, clockOffset, confirmed: [sighting ids],
 *          badges: [{ id, have, need }] }. An account saved by an older version lacks everything from bonus on.
 * For points to show, use useRewards, which adds what the account does not include yet.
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
    /** Deletes the account on the server, then everything about the student on this phone. Throws ApiError when offline. */
    deleteAccount: async (userId) => {
      await api('/me', { method: 'DELETE' });
      await client.cancelQueries({ queryKey: queryKeys.account });
      await forgetStudent(userId);
      client.removeQueries({ queryKey: queryKeys.private });
    },
  };
}
