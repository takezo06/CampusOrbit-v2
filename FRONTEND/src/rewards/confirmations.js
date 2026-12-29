/** Where a phone keeps what My account last showed: { [sightingId]: confirmations }. */
export const seenConfirmationsKey = (userId) => `seenConfirmations:${userId}`;

/** How many students confirmed each recent report, or null for an account saved before these counts. */
export function countConfirmations(account) {
  if (!account.today) return null;
  return Object.fromEntries(account.recent.filter(({ hidden }) => !hidden).map(({ id, confirmations }) => [id, confirmations]));
}

/** Whether a sighting has more confirmations than were seen. Nothing is new on a phone that has not seen any yet. */
export const hasMore = (counts, seen, id) => Boolean(seen) && counts?.[id] > (seen[id] ?? 0);
