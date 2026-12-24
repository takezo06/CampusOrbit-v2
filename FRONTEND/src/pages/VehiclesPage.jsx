import { FaArrowsRotate } from 'react-icons/fa6';
import VehicleList from '@/components/VehicleList';
import { useTransit, useUsualTimes } from '@/hooks/useTransit';
import { formatAge, formatHour } from '@/lib/time';

export default function VehiclesPage() {
  const { status, stops, updatedAgo, refresh } = useTransit();
  const usualTimes = useUsualTimes();

  const hoursByStop = new Map();
  for (const { stopId, hour } of usualTimes) {
    hoursByStop.set(stopId, [...(hoursByStop.get(stopId) ?? []), hour]);
  }
  const stopsWithHours = stops.filter((stop) => hoursByStop.has(stop.id));

  return (
    <section className="orbit-container flex flex-col gap-10 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="orbit-h1">Vehicles</h1>
          {status === 'ready' && <p className="text-[#5f5c5c]">Updated {formatAge(updatedAgo)}</p>}
        </div>
        <button
          type="button"
          onClick={() => refresh()}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#840000] px-4 font-semibold text-[#840000] hover:bg-[#840000]/5"
        >
          <FaArrowsRotate aria-hidden="true" />
          Refresh
        </button>
      </div>

      <VehicleList />

      <section aria-labelledby="usual-times-heading" className="flex flex-col gap-4">
        <h2 id="usual-times-heading" className="text-2xl font-bold text-[#1e1e1e]">Usual times by stop</h2>
        {usualTimes.length === 0 ? (
          <p className="text-[#5f5c5c]">Usual times will appear after a few days of reports.</p>
        ) : (
          <>
            <ul className="orbit-card grid list-none gap-4 md:grid-cols-2">
              {stopsWithHours.map((stop) => (
                <li key={stop.id} className="min-w-0">
                  <h3 className="break-words font-bold text-[#1e1e1e]">{stop.name}</h3>
                  <p className="text-[#5f5c5c]">
                    {[...hoursByStop.get(stop.id)].sort((a, b) => a - b).map(formatHour).join(', ')}
                  </p>
                </li>
              ))}
            </ul>
            <p className="text-sm text-[#5f5c5c]">Based on student reports from the last 28 days. Not an official schedule.</p>
          </>
        )}
      </section>
    </section>
  );
}
