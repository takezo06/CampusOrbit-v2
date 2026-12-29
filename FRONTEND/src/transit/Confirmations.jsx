import { PiCheckCircleFill } from 'react-icons/pi';
import { plural } from '@/lib/text';

/** How many students also saw it, or nothing when nobody has said so. Callers also pass sightingId. */
export default function Confirmations({ count, isOld }) {
  if (count === 0) return null;
  return (
    <p className={`flex items-center gap-2 ${isOld ? 'text-muted' : 'text-fresh'}`}>
      <PiCheckCircleFill aria-hidden="true" className="h-5 w-5 shrink-0" />
      Confirmed by {plural(count, 'student')}
    </p>
  );
}
