import { useRef, useState } from 'react';
import { PiArrowsClockwiseBold } from 'react-icons/pi';
import { formatAge } from '@/lib/time';
import { play } from '@/ui/motion';
import { useTransit } from './useTransit';

/** How fresh the sightings are, with a button to download them again. For the maroon area of Home. */
export default function RefreshButton() {
  const { status, updatedAgo, refresh, isPaused } = useTransit();
  const [outcome, setOutcome] = useState('');
  const arrows = useRef(null);

  // With no signal the download waits instead of failing, so say so now.
  const failed = outcome === 'failed' || (outcome === 'waiting' && isPaused);

  const refreshNow = async () => {
    play(arrows.current, { transform: ['rotate(0deg)', 'rotate(360deg)'] }, { duration: 0.7 });
    setOutcome('waiting'); // Clears the message, so the same words are announced again next time.
    // A second press joins the download already running, so it is not reported as finished early.
    const { isError } = await refresh({ cancelRefetch: false });
    setOutcome(isError ? 'failed' : 'refreshed');
  };

  return (
    <div className="flex flex-col items-start">
      <button type="button" onClick={refreshNow} aria-label="Refresh" className="orbit-btn orbit-btn-quiet -ml-3 !px-3">
        <span ref={arrows} className="shrink-0"><PiArrowsClockwiseBold aria-hidden="true" className="h-5 w-5" /></span>
        {status === 'ready' ? `Updated ${formatAge(updatedAgo)}` : 'Refresh'}
      </button>
      {/* Success shows in "Updated", so only a failure needs to be seen here. */}
      <p role="status" className={failed ? 'text-sm' : 'sr-only'}>
        {outcome === 'refreshed' && 'Sightings refreshed.'}
        {failed && 'Could not refresh. Showing the sightings saved on this phone.'}
      </p>
    </div>
  );
}
