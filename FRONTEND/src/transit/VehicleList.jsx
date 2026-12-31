import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { OLD_AFTER_MS } from '@shared/rules';
import { PiCaretDownBold } from 'react-icons/pi';
import { Link } from 'react-router-dom';
import DriverPhoto from '@/drivers/DriverPhoto';
import { formatClock, formatDateTime } from '@/lib/time';
import { play } from '@/ui/motion';
import { Bone } from '@/ui/Skeleton';
import { useReorder } from '@/ui/useReorder';
import AgeBadge from './AgeBadge';
import ConfirmButton from './ConfirmButton';
import Confirmations from './Confirmations';
import TransitGate from './TransitGate';

const lastSeen = (vehicle) => vehicle.sightings[0]?.seenAt ?? 0;

/**
 * A function that gives a vehicle's card its key for useReorder. A card with a newer sighting counts as a new one,
 * so it slides in while the others move aside. When its newest sighting is taken away it keeps its key.
 */
function useCardKeys(vehicles) {
  const [shown, setShown] = useState({}); // By vehicle: when its sighting was seen, and the time in its key
  const next = Object.fromEntries(vehicles.map((vehicle) => {
    const seenAt = lastSeen(vehicle);
    const before = shown[vehicle.id];
    return [vehicle.id, { seenAt, version: before && seenAt <= before.seenAt ? before.version : seenAt }];
  }));
  if (vehicles.some(({ id }) => next[id].seenAt !== shown[id]?.seenAt)) setShown(next);
  return ({ id }) => `${id}-${next[id].version}`;
}

/** The newest sighting comes first. When all are old, a card above them says so. The cards come in one by one, further when isArriving: the app was just opened */
export default function VehicleList({ isArriving = false }) {
  return <TransitGate skeleton={<CardBones />}>{(transit) => <Cards {...transit} isArriving={isArriving} />}</TransitGate>;
}

/** The shapes of the cards. */
export function CardBones() {
  return (
    <div className="orbit-parts grid items-start gap-4 md:grid-cols-2">
      {['w-3/5', 'w-2/5', 'w-1/2'].map((width) => (
        <div key={width} className="orbit-card flex flex-col gap-1">
          <Bone className={`!h-7 ${width}`} />
          <Bone className="w-4/5" />
          <Bone className="mt-4 w-1/2" />
        </div>
      ))}
    </div>
  );
}

function Cards({ vehicles, stopName, now, isArriving }) {
  const list = useRef(null);
  const sorted = vehicles.toSorted((a, b) => lastSeen(b) - lastSeen(a));
  const isOld = (vehicle) => now - lastSeen(vehicle) >= OLD_AFTER_MS;
  const isNothingRecent = isOld(sorted[0]);
  const cardKey = useCardKeys(vehicles);
  useReorder(list, [...(isNothingRecent ? ['nothing-recent'] : []), ...sorted.map(cardKey)]);

  useLayoutEffect(() => {
    // When the app opens, the skeleton leaves first.
    const [from, duration, step, wait] = isArriving ? [40, 0.6, 0.09, 0.16] : [12, 0.4, 0.05, 0];
    // The card inside each item, because useReorder moves the item itself.
    [...list.current.children].forEach(({ firstElementChild: card }, index) => {
      const options = { duration, delay: wait + step * Math.min(index, 5) };
      play(card, { transform: [`translateY(${from}px)`, 'none'], opacity: [0, 1] }, options)?.finished.then(() => {
        // Otherwise the card would no longer give under a finger.
        card.style.transform = '';
        card.style.opacity = '';
      });
    });
  }, [isArriving]);

  return (
    <ul ref={list} className="orbit-still grid list-none items-start gap-4 p-0 md:grid-cols-2">
      {isNothingRecent && <NothingRecent />}
      {sorted.map((vehicle) => (
        <VehicleCard key={vehicle.id} cardKey={cardKey(vehicle)} vehicle={vehicle} stopName={stopName} now={now} isOld={isOld(vehicle)} />
      ))}
    </ul>
  );
}

function NothingRecent() {
  return (
    <li data-key="nothing-recent" className="md:col-span-2">
      <div className="orbit-card flex flex-col items-start gap-3">
        <h3 className="orbit-h2">No recent sightings</h3>
        <p className="text-muted">Nobody has reported a jeep in the last {OLD_AFTER_MS / 60_000} minutes. If you see one, let others know.</p>
        <Link to="/report" className="orbit-btn orbit-btn-primary">Report a sighting</Link>
      </div>
    </li>
  );
}

function VehicleCard({ cardKey, vehicle, stopName, now, isOld }) {
  const plateId = useId();
  const [latest, ...earlier] = vehicle.sightings;
  const badge = usePulse(lastSeen(vehicle));

  return (
    <li data-key={cardKey} data-tour="sighting" className="min-w-0">
      <div className="orbit-card orbit-press flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <h3 className={isOld ? 'orbit-h2 text-muted' : 'orbit-stop'}>{latest ? stopName(latest.stopId) : 'No sightings yet'}</h3>
            {latest && <span data-tour="age" className="inline-flex"><AgeBadge ref={badge} seenAt={latest.seenAt} now={now} /></span>}
          </div>
          {vehicle.driver && (
            <Link to={`/drivers/${vehicle.driver.id}`} className="inline-flex min-h-11 max-w-full items-center gap-2 self-start rounded-xl font-semibold">
              <DriverPhoto src={vehicle.driver.photoUrl} className="w-8 rounded-full" />
              <span className="min-w-0"><span className="sr-only">Driver:</span>{' '}{vehicle.driver.nickname}</span>
            </Link>
          )}
          <p className="tabular-nums text-muted">
            <span id={plateId}>{vehicle.plateNumber}</span>, body no. {vehicle.bodyNumber}
            {latest && <>. Seen at {formatClock(latest.seenAt)}.</>}
          </p>
        </div>

        {latest && <LatestSighting sighting={latest} isOld={isOld} describedBy={plateId} />}

        {earlier.length > 0 && (
          <details className="orbit-details group -mb-3 text-muted open:mb-0">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-xl font-semibold text-accent [&::-webkit-details-marker]:hidden">
              Earlier sightings
              <PiCaretDownBold aria-hidden="true" className="h-5 w-5 shrink-0 transition-transform duration-300 ease-orbit group-open:rotate-180 motion-reduce:transition-none" />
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
      </div>
    </li>
  );
}

/** A ref for the age badge, which swells once when this card gets a newer sighting than it had. */
function usePulse(seenAt) {
  const badge = useRef(null);
  const shown = useRef(seenAt);

  useEffect(() => {
    if (seenAt > shown.current) play(badge.current, { transform: ['scale(1)', 'scale(1.15)', 'scale(1)'] }, { duration: 0.7, delay: 0.3 });
    shown.current = seenAt;
  }, [seenAt]);

  return badge;
}

function LatestSighting({ sighting, isOld, describedBy }) {
  return (
    <div className="flex flex-col gap-3 empty:hidden">
      {sighting.note && <p className="break-words">{sighting.note}</p>}
      <Confirmations sightingId={sighting.id} count={sighting.confirmations} isOld={isOld} />
      {/* The key resets "Confirmed" when a newer sighting takes this one's place. */}
      {!isOld && <ConfirmButton key={sighting.id} sightingId={sighting.id} describedBy={describedBy} />}
    </div>
  );
}
