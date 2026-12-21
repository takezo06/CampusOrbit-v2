import { useTransit } from '@/hooks/useTransit';
import { OLD_AFTER_MS, formatAge, formatClock, formatDateTime } from '@/lib/time';
import ConfirmButton from './ConfirmButton';

export default function VehicleList() {
  const { status, stops, vehicles, now } = useTransit();

  if (status === 'loading') return <p className="text-[#5f5c5c]">Loading sightings...</p>;
  if (status === 'empty') {
    return <p className="text-[#5f5c5c]">No sightings saved on this phone yet. Connect to the internet once to download them.</p>;
  }
  if (vehicles.length === 0) return <p className="text-[#5f5c5c]">No vehicles are running in the pilot right now.</p>;

  const stopNames = new Map(stops.map((stop) => [stop.id, stop.name]));
  return (
    <ul className="grid list-none gap-4 p-0 md:grid-cols-2">
      {vehicles.map((vehicle) => (
        <VehicleCard key={vehicle.id} vehicle={vehicle} stopNames={stopNames} now={now} />
      ))}
    </ul>
  );
}

function VehicleCard({ vehicle, stopNames, now }) {
  const [latest, ...earlier] = vehicle.sightings;

  return (
    <li className="orbit-card flex min-w-0 flex-col gap-3">
      <div>
        <h3 className="break-words text-2xl font-bold text-[#1e1e1e]">{vehicle.plateNumber}</h3>
        <p className="text-[#5f5c5c]">Body no. {vehicle.bodyNumber}</p>
      </div>

      {latest ? <LatestSighting sighting={latest} stopNames={stopNames} now={now} /> : <p className="font-semibold">No sightings yet</p>}

      {earlier.length > 0 && (
        <details className="text-[#5f5c5c]">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold text-[#840000]">Earlier sightings</summary>
          <ul className="list-none gap-1 p-0">
            {earlier.map((sighting) => (
              <li key={sighting.id} className="py-1">
                {stopNames.get(sighting.stopId) ?? 'Unknown stop'}, {formatDateTime(sighting.seenAt)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

function LatestSighting({ sighting, stopNames, now }) {
  const age = now - sighting.seenAt;
  const isOld = age >= OLD_AFTER_MS;

  return (
    <div className="flex flex-col gap-2">
      {isOld && <p className="font-semibold text-[#5f5c5c]">Old sighting</p>}
      <p className={isOld ? 'break-words text-[#5f5c5c]' : 'break-words font-semibold text-[#1e1e1e]'}>
        {stopNames.get(sighting.stopId) ?? 'Unknown stop'}
      </p>
      <p className="text-[#5f5c5c]">
        <time dateTime={new Date(sighting.seenAt).toISOString()}>
          {formatAge(age)}, {formatClock(sighting.seenAt)}
        </time>
      </p>
      {sighting.note && <p className="break-words text-[#1e1e1e]">{sighting.note}</p>}
      {sighting.confirmations > 0 && (
        <p className="text-[#5f5c5c]">
          Confirmed by {sighting.confirmations} {sighting.confirmations === 1 ? 'student' : 'students'}
        </p>
      )}
      {/* The key resets "Confirmed" when a newer sighting takes this one's place. */}
      <ConfirmButton key={sighting.id} sighting={sighting} now={now} />
    </div>
  );
}
