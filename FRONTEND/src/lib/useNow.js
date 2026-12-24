import { useEffect, useState } from 'react';

/** The phone's time, updated regularly so text such as "3 min ago" stays true while the page is open. */
export function useNow(everyMs) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(timer);
  }, [everyMs]);
  return now;
}
