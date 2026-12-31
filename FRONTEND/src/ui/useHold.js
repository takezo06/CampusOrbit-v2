import { useEffect, useState } from 'react';

const HOLD_MS = 600; // The first 300 ms of it, the page is still sliding in
const opened = new Set(); // Lasts until the app is closed or reloaded

/**
 * Whether a page should still show its skeleton although it may be ready. True for a moment the first time a page is
 * opened, so that its skeleton can be seen, and never again after that. Without a page it is always false.
 */
export function useHold(page) {
  const [isHolding, setIsHolding] = useState(() => page !== undefined && !opened.has(page));

  useEffect(() => {
    if (!isHolding) return undefined;
    const timer = setTimeout(() => {
      opened.add(page);
      setIsHolding(false);
    }, HOLD_MS);
    return () => clearTimeout(timer);
  }, [isHolding, page]);

  return isHolding;
}
