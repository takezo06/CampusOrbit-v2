/** Where a phone keeps what My account last showed: { [sightingId]: confirmations }. */
export const seenConfirmationsKey = (userId) => `seenConfirmations:${userId}`;

/** The recent reports with their confirmations, or null for an account saved before these counts. */
export const reportsWithCounts = (account) =>
  (account.today ? account.recent.map(({ id, confirmations, hidden }) => ({ id, confirmations, hidden })) : null);

/**
 * What to save as seen. A hidden report shows no count, so it keeps the one that was seen before. Without one it
 * counts as seen, or old confirmations would be news when an admin shows it again.
 */
export const toSeen = (reports, before) =>
  Object.fromEntries(reports.map(({ id, confirmations, hidden }) => [id, hidden ? before?.[id] ?? confirmations : confirmations]));

/** Whether a report has more confirmations than were seen. Nothing is new on a phone that has not seen any yet. */
export const hasNews = ({ id, confirmations, hidden }, seen) => Boolean(seen) && !hidden && confirmations > (seen[id] ?? 0);
