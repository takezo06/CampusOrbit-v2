import { useEffect, useState } from 'react';
import { useAccount } from '@/account/useAccount';
import { useTourSeen } from './useTour';

const KEY = 'invite';

function readLast() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // Storage is blocked.
  }
}

function writeLast(invite) {
  try {
    localStorage.setItem(KEY, invite);
  } catch {
    // Storage is blocked. The card then shows a moment later.
  }
}

/** The service worker controls every page after the first visit. Browsers without one never count as new. */
const isFirstVisit = () => 'serviceWorker' in navigator && !navigator.serviceWorker.controller;

/**
 * Which card this phone may show on Home: 'tour' for newcomers, 'welcome' for students without a report, or 'none'.
 * The account and the tour are read from the phone's database, which takes longer than the first render. The card
 * would then push down the sightings. So the last answer is also kept where it can be read at once.
 * null: not known yet, on a phone that had the app before this answer was kept.
 * hasJoined: Home was opened by joining, which may be before the last answer is put right
 */
export function useInvite(hasJoined = false) {
  const { account, isLoaded } = useAccount();
  const isSeen = useTourSeen();
  const [last] = useState(() => readLast() ?? (isFirstVisit() ? 'tour' : null));

  if (!isLoaded || isSeen === undefined) return last === 'tour' && hasJoined ? 'welcome' : last;
  if (account) return account.reportCount > 0 ? 'none' : 'welcome';
  return isSeen ? 'none' : 'tour';
}

/** Keeps the last answer right on every page, because signing in and finishing the tour happen away from Home. */
export function useRememberInvite() {
  const invite = useInvite();
  useEffect(() => {
    if (invite) writeLast(invite);
  }, [invite]);
}
