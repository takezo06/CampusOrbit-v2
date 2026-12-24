import { USUAL_TIMES_DAYS } from '@shared/rules';
import { FaArrowsRotate } from 'react-icons/fa6';
import { formatAge, formatHour } from '@/lib/time';
import { useTransit } from './useTransit';
import { useUsualTimes } from './useUsualTimes';
import VehicleList from './VehicleList';

export default function VehiclesPage() {
  const { status, updatedAgo, refresh } = useTransit();

  return (
    <section className="orbit-container flex flex-col gap-10 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="orbit-h1">Vehicles</h1>
          {status === 'ready' && <p className="text-muted">Updated {formatAge(updatedAgo)}</p>}
        </div>
        <button type="button" onClick={() => refresh()} className="orbit-btn-outline">
          <FaArrowsRotate aria-hidden="true" />
          Refresh
        </button>
      </div>

      <VehicleList />
      <UsualTimes />
    </section>
  );
}

function UsualTimes() {
  const { stops } = useTransit();
  const usualTimes = useUsualTimes();
  const hoursAt = (stop) => usualTimes.filter(({ stopId }) => stopId === stop.id).map(({ hour }) => formatHour(hour));

  return (
    <section aria-labelledby="usual-times-heading" className="flex flex-col gap-4">
      <h2 id="usual-times-heading" className="text-2xl font-bold">Usual times by stop</h2>
      {usualTimes.length === 0 ? (
        <p className="text-muted">Usual times will appear after a few days of reports.</p>
      ) : (
        <>
          <ul className="orbit-card grid list-none gap-4 md:grid-cols-2">
            {stops.filter((stop) => hoursAt(stop).length > 0).map((stop) => (
              <li key={stop.id} className="min-w-0">
                <h3 className="break-words font-bold">{stop.name}</h3>
                <p className="text-muted">{hoursAt(stop).join(', ')}</p>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">
            Based on student reports from the last {USUAL_TIMES_DAYS} days. Not an official schedule.
          </p>
        </>
      )}
    </section>
  );
}
