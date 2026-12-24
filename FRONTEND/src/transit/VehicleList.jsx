import { OLD_AFTER_MS } from '@shared/rules';
import { plural } from '@/lib/text';
import { formatAge, formatClock, formatDateTime } from '@/lib/time';
import ConfirmButton from './ConfirmButton';
import TransitGate from './TransitGate';

export default function VehicleList() {
  return (
    <TransitGate>
      {({ vehicles, stopName, now }) => (
        <ul className="grid list-none gap-4 p-0 md:grid-cols-2">
          {vehicles.map((vehicle) => (
            <VehicleCard key={vehicle.id} vehicle={vehicle} stopName={stopName} now={now} />
          ))}
        </ul>
      )}
    </TransitGate>
  );
}

function VehicleCard({ vehicle, stopName, now }) {
  const [latest, ...earlier] = vehicle.sightings;

  return (
    <li className="orbit-card flex min-w-0 flex-col gap-3">
      <div>
        <h3 className="break-words text-2xl font-bold">{vehicle.plateNumber}</h3>
        <p className="text-muted">Body no. {vehicle.bodyNumber}</p>
      </div>

      {latest ? <LatestSighting sighting={latest} stopName={stopName} now={now} /> : <p className="font-semibold">No sightings yet</p>}

      {earlier.length > 0 && (
        <details className="text-muted">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold text-maroon">Earlier sightings</summary>
          <ul className="list-none gap-1 p-0">
            {earlier.map((sighting) => (
              <li key={sighting.id} className="py-1">
                {stopName(sighting.stopId)}, {formatDateTime(sighting.seenAt)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

function LatestSighting({ sighting, stopName, now }) {
  const age = now - sighting.seenAt;
  const isOld = age >= OLD_AFTER_MS;

  return (
    <div className="flex flex-col gap-2">
      {isOld && <p className="font-semibold text-muted">Old sighting</p>}
      <p className={isOld ? 'break-words text-muted' : 'break-words font-semibold'}>{stopName(sighting.stopId)}</p>
      <p className="text-muted">
        <time dateTime={new Date(sighting.seenAt).toISOString()}>
          {formatAge(age)}, {formatClock(sighting.seenAt)}
        </time>
      </p>
      {sighting.note && <p className="break-words">{sighting.note}</p>}
      {sighting.confirmations > 0 && <p className="text-muted">Confirmed by {plural(sighting.confirmations, 'student')}</p>}
      {/* The key resets "Confirmed" when a newer sighting takes this one's place. */}
      {!isOld && <ConfirmButton key={sighting.id} sightingId={sighting.id} />}
    </div>
  );
}
