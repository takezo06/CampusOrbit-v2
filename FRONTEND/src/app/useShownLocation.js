import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useLocation, useNavigationType } from 'react-router-dom';
import { letTapsThrough } from '@/ui/letTapsThrough';

/** The first part of the path. A change after it, such as an admin tab, stays on the same page. */
export const pageOf = (location) => location.pathname.split('/')[1];

// The order of the tabs. The last three share the account tab, and every other page comes after them.
const PLACES = { '': 0, stops: 1, report: 2, about: 3, dashboard: 4, login: 4, signup: 4 };
const placeOf = (location) => PLACES[pageOf(location)] ?? 5;

function directionOf(from, to, navigationType) {
  const steps = placeOf(to) - placeOf(from);
  if (steps === 0) return navigationType === 'POP' ? 'back' : 'forward';
  return steps < 0 ? 'back' : 'forward';
}

/**
 * On Back, the browser would scroll to where the next page was left while the old page is still shown, so the
 * old one would jump before it slides away. Layout scrolls every new page to its top anyway.
 * Starts with the first press or key, which comes before any link is followed, so that returning to the same
 * place after a reload stays the browser's work alone.
 */
function useOwnScrolling() {
  useEffect(() => {
    const own = () => {
      history.scrollRestoration = 'manual';
    };
    const giveBack = () => {
      history.scrollRestoration = 'auto';
    };
    const inputs = ['pointerdown', 'keydown', 'click']; // Screen readers may send only a click
    inputs.forEach((type) => window.addEventListener(type, own, true));
    window.addEventListener('pagehide', giveBack);
    return () => {
      inputs.forEach((type) => window.removeEventListener(type, own, true));
      window.removeEventListener('pagehide', giveBack);
    };
  }, []);
}

/**
 * The location whose page is on screen. It follows the address at once, except when the page changes:
 * then the browser first takes a picture of the old page, so that shared.css can slide between the two.
 * Works with any router. <Link viewTransition> would need a data router and a change to every link.
 */
export function useShownLocation() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const [shown, setShown] = useState(location);
  const latest = useRef(location);
  const isWaiting = useRef(false); // For the browser's picture of the old page
  const isAnimated = useRef(false);
  const isNewPage = pageOf(location) !== pageOf(shown);

  if (!isNewPage && location !== shown) setShown(location);
  useOwnScrolling();

  // Some browsers slide the page themselves when someone swipes back.
  useEffect(() => {
    const onPopState = (event) => {
      isAnimated.current = event.hasUAVisualTransition ?? false;
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useLayoutEffect(() => {
    latest.current = location;
    const wasAnimated = isAnimated.current;
    isAnimated.current = false;
    if (!isNewPage) return;
    document.documentElement.dataset.direction = directionOf(shown, location, navigationType);
    if (isWaiting.current) return; // The change about to happen will show this page instead.

    const show = () => {
      isWaiting.current = false;
      // Layout's effects run in here too, so the picture of the new page has its scroll position and focus.
      flushSync(() => setShown(latest.current));
    };
    // A page that only redirects has no heading, so there is nothing to slide away and no reason to wait.
    if (!document.startViewTransition || wasAnimated || !document.querySelector('main h1')) {
      setShown(location);
      return;
    }
    isWaiting.current = true;
    const transition = document.startViewTransition(show);
    transition.ready.catch(() => {}); // Another page change or a tap may cut it short.
    letTapsThrough(transition);
  }, [location, navigationType, shown, isNewPage]);

  return shown;
}
