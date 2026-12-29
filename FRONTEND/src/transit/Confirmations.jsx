import { useEffect, useRef } from 'react';
import { PiCheckCircleFill } from 'react-icons/pi';
import { plural } from '@/lib/text';
import { useRewards } from '@/rewards/useRewards';
import { play } from '@/ui/motion';

/** How many students also saw it, or nothing when nobody has said so. Counts this student's own at the tap. */
export default function Confirmations({ sightingId, count, isOld }) {
  const award = useRewards()?.awards.find(({ id, kind }) => kind === 'confirm' && id === sightingId);
  // The award knows the count with this student in it. Once the sightings are refreshed, count does too.
  const shown = Math.max(count, award?.confirmations ?? 0);
  const line = useRef(null);
  const last = useRef(shown);

  useEffect(() => {
    if (shown > last.current) play(line.current, { transform: ['translateY(8px)', 'none'], opacity: [0, 1] });
    last.current = shown;
  }, [shown]);

  if (shown === 0) return null;
  return (
    <p ref={line} className={`flex items-center gap-2 ${isOld ? 'text-muted' : 'text-fresh'}`}>
      <PiCheckCircleFill aria-hidden="true" className="h-5 w-5 shrink-0" />
      Confirmed by {plural(shown, 'student')}
    </p>
  );
}
