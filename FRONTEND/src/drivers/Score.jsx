import { PiStarFill } from 'react-icons/pi';
import { plural } from '@/lib/text';
import { formatAverage } from './formatAverage';

/** A driver's average on one line, always with how many ratings it comes from. */
export default function Score({ driver: { average, ratingCount } }) {
  if (ratingCount === 0) return <span className="text-muted">No ratings yet</span>;
  return (
    <span className="flex flex-wrap items-center gap-x-1 tabular-nums">
      <PiStarFill aria-hidden="true" className="h-4 w-4 shrink-0 text-accent" />
      <span className="font-semibold">{formatAverage(average)}<span className="sr-only"> out of 5</span></span>
      <span className="text-muted">({plural(ratingCount, 'rating')})</span>
    </span>
  );
}
