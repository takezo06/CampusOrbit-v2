import { useState } from 'react';
import { USUAL_TIMES_DAYS } from '@shared/rules';
import { PiArrowsClockwiseBold } from 'react-icons/pi';
import { formatAge, formatHour } from '@/lib/time';
import Page from '@/ui/Page';
import Section from '@/ui/Section';
import { useTransit } from './useTransit';
import { useUsualTimes } from './useUsualTimes';
import VehicleList from './VehicleList';

export default function VehiclesPage() {
  const { status, updatedAgo, refresh, isPaused } = useTransit();
  const [outcome, setOutcome] = useState('');

  // With no signal the download waits instead of failing, so say so now.
  const failed = outcome === 'failed' || (outcome === 'waiting' && isPaused);

  const refreshNow = async () => {
    setOutcome('waiting'); // Clears the message, so the same words are announced again next time.
    // A second press joins the download already running, so it is not reported as finished early.
    const { isError } = await refresh({ cancelRefetch: false });
    setOutcome(isError ? 'failed' : 'refreshed');
  };

  return (
    <Page
      title="Vehicles"
      intro={status === 'ready' ? `Updated ${formatAge(updatedAgo)}` : undefined}
      action={
        <button type="button" onClick={refreshNow} className="orbit-btn orbit-btn-secondary">
          <PiArrowsClockwiseBold aria-hidden="true" className="h-5 w-5" />
          Refresh
        </button>
      }
    >
      {/* Success shows in "Updated", so only a failure needs to be seen here. */}
      <p role="status" className={failed ? 'text-muted' : 'sr-only'}>
        {outcome === 'refreshed' && 'Sightings refreshed.'}
        {failed && 'Could not refresh. Showing the sightings saved on this phone.'}
      </p>
      <div>
        <h2 className="sr-only">Latest sightings</h2>
        <VehicleList />
      </div>
      <UsualTimes />
    </Page>
  );
}

function UsualTimes() {
  const { stops } = useTransit();
  const usualTimes = useUsualTimes();
  const hoursAt = (stop) => usualTimes.filter(({ stopId }) => stopId === stop.id).map(({ hour }) => formatHour(hour));

  return (
    <Section title="Usual times by stop">
      {usualTimes.length === 0 ? (
        <p className="orbit-card text-muted">Usual times will appear after a few days of reports.</p>
      ) : (
        <>
          <ul className="orbit-list">
            {stops.filter((stop) => hoursAt(stop).length > 0).map((stop) => (
              <li key={stop.id} className="orbit-row">
                <h3 className="orbit-h3">{stop.name}</h3>
                <p className="tabular-nums text-muted">{hoursAt(stop).join(', ')}</p>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">
            Based on student reports from the last {USUAL_TIMES_DAYS} days. Not an official schedule.
          </p>
        </>
      )}
    </Section>
  );
}
