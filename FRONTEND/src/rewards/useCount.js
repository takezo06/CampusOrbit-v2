import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '@/ui/motion';

const DURATION_MS = 900;
const settle = (progress) => 1 - (1 - progress) ** 3;

/** A number that runs from start to value, and later from what is on screen to each new value. Not rounded. */
export function useCount(value, start) {
  const [shown, setShown] = useState(start);
  const current = useRef(start);

  useEffect(() => {
    const from = current.current;
    if (from === value) return undefined;
    const startedAt = performance.now();
    const duration = prefersReducedMotion() ? 0 : DURATION_MS;
    let frame = requestAnimationFrame(function tick(now) {
      const elapsed = Math.max(0, now - startedAt);
      const isDone = elapsed >= duration;
      current.current = isDone ? value : from + (value - from) * settle(elapsed / duration);
      setShown(current.current);
      if (!isDone) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return shown;
}
