import { useId } from 'react';
import { OLD_AFTER_MS } from '@shared/rules';
import { PiCaretDownBold, PiCheckCircleFill, PiClockBold, PiClockCounterClockwiseBold } from 'react-icons/pi';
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
  const plateId = useId();
  const [latest, ...earlier] = vehicle.sightings;
  const age = latest ? now - latest.seenAt : 0;
  const isOld = age >= OLD_AFTER_MS;

  return (
    <li className="orbit-card flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 id={plateId} className="orbit-h3">{vehicle.plateNumber}</h3>
          <p className="text-muted">Body no. {vehicle.bodyNumber}</p>
        </div>
        {latest && <AgeBadge seenAt={latest.seenAt} age={age} isOld={isOld} />}
      </div>

      {latest ? (
        <LatestSighting sighting={latest} stopName={stopName} isOld={isOld} describedBy={plateId} />
      ) : (
        <p className="orbit-h2 text-muted">No sightings yet</p>
      )}

      {earlier.length > 0 && (
        <details className="group -mb-3 mt-auto text-muted open:mb-0">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl font-semibold text-accent [&::-webkit-details-marker]:hidden">
            Earlier sightings
            <PiCaretDownBold aria-hidden="true" className="h-5 w-5 shrink-0 group-open:rotate-180" />
          </summary>
          <ul className="flex list-none flex-col gap-2 p-0 tabular-nums">
            {earlier.map((sighting) => (
              <li key={sighting.id}>
                {stopName(sighting.stopId)}, {formatDateTime(sighting.seenAt)}
              </li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

/** How long ago. Old sightings say so in words and have their own icon, so colour is not the only sign. */
function AgeBadge({ seenAt, age, isOld }) {
  const Icon = isOld ? PiClockCounterClockwiseBold : PiClockBold;

  return (
    <p className={isOld ? 'orbit-badge' : 'orbit-badge-fresh'}>
      <Icon aria-hidden="true" />
      {isOld && (
        <>
          <span>Old sighting</span>
          <span aria-hidden="true">·</span>
        </>
      )}
      <time dateTime={new Date(seenAt).toISOString()}>{formatAge(age)}</time>
    </p>
  );
}

function LatestSighting({ sighting, stopName, isOld, describedBy }) {
  return (
    <div className="flex flex-col gap-2">
      <div>
        <p className={isOld ? 'orbit-h2 text-muted' : 'orbit-h2'}>{stopName(sighting.stopId)}</p>
        <p className="tabular-nums text-muted">Seen at {formatClock(sighting.seenAt)}</p>
      </div>
      {sighting.note && <p className="break-words">{sighting.note}</p>}
      {sighting.confirmations > 0 && (
        <p className={`flex items-center gap-2 ${isOld ? 'text-muted' : 'text-fresh'}`}>
          <PiCheckCircleFill aria-hidden="true" className="h-5 w-5 shrink-0" />
          Confirmed by {plural(sighting.confirmations, 'student')}
        </p>
      )}
      {/* The key resets "Confirmed" when a newer sighting takes this one's place. */}
      {!isOld && <ConfirmButton key={sighting.id} sightingId={sighting.id} describedBy={describedBy} />}
    </div>
  );
}
