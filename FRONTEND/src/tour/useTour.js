import { useLocation, useNavigate } from 'react-router-dom';
import { useAccount } from '@/account/useAccount';
import { writeSaved } from '@/lib/db';
import { useSaved } from '@/lib/useSaved';
import { helpTips, tourSteps } from './tips';

const TOUR_SEEN_KEY = 'tourSeen';
export const TOUR_START = '/?tour=1';

/** Whether this phone has finished, skipped or turned down the tour. undefined while it is being read. */
export function useTourSeen() {
  const saved = useSaved(TOUR_SEEN_KEY);
  return saved === undefined ? undefined : saved === true;
}
export const markTourSeen = () => writeSaved(TOUR_SEEN_KEY, true);

/** Adds a parameter to an address that may already have some. */
const withParam = (address, name, value) => `${address}${address.includes('?') ? '&' : '?'}${name}=${value}`;

/**
 * The tip on screen, if any. It is kept in the address, as ?tour=2 or ?help=1, so Back goes to the
 * previous tip, a reload keeps it, and leaving the page ends it.
 * tip: null when there is none, otherwise { id, target?, title, text }
 */
export function useTour() {
  const { pathname, search, state } = useLocation();
  const navigate = useNavigate();
  const { account, isLoaded } = useAccount();
  const params = new URLSearchParams(search);
  const isGuest = !account;
  const isTour = params.has('tour');

  const tips = isTour
    ? tourSteps(isGuest).map((step) => step.path.split('?')[0] === pathname && step.tip)
    : helpTips(pathname, { isGuest, isPractice: params.has('practice') });
  const number = Number(params.get(isTour ? 'tour' : 'help'));
  // Until the account is read, a student would be taken for a guest.
  const tip = (isLoaded && tips[number - 1]) || null;

  /** This page's address with another tip, or with none. */
  const here = (name, value) => {
    const next = new URLSearchParams(search);
    next.delete('tour');
    next.delete('help');
    if (name) next.set(name, value);
    const query = next.toString();
    return pathname + (query && `?${query}`);
  };

  return {
    tip,
    number,
    count: tips.length,
    isTour,
    isGuest,
    next: () => {
      if (isTour) navigate(withParam(tourSteps(isGuest)[number].path, 'tour', number + 1));
      else navigate(here('help', number + 1), { replace: true, state });
    },
    close: () => {
      if (isTour) markTourSeen();
      // Home reads this at once. What the phone has saved comes a moment later.
      navigate(here(), { replace: true, state: isTour ? { ...state, isTourSeen: true } : state });
    },
    skipToSignUp: () => {
      markTourSeen();
      navigate('/signup');
    },
    openHelp: () => navigate(here('help', 1), { replace: true, state }),
    startTour: () => navigate(TOUR_START),
  };
}
