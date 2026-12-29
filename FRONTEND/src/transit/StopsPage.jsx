import { PiCaretDownBold } from 'react-icons/pi';
import { useSearchParams } from 'react-router-dom';
import { plural } from '@/lib/text';
import Page from '@/ui/Page';
import AgeBadge from './AgeBadge';
import StopSightings from './StopSightings';
import TransitGate from './TransitGate';

const lastSeen = (stop) => stop.sightings?.[0]?.seenAt ?? 0;

/** Every stop and what was seen there. For reading only: confirming is on Home. */
export default function StopsPage() {
  const { isOpen, setOpen } = useOpenStops();

  return (
    <Page title="Stops" intro="Open a stop to see which jeeps were seen there, newest first.">
      <TransitGate needsVehicles={false}>
        {({ stops, now }) =>
          stops.length === 0 ? (
            <p className="orbit-card text-muted">No stops are in use right now.</p>
          ) : (
            <ul className="orbit-list">
              {/* Stops with no sightings keep their order on the route, at the end. */}
              {stops.toSorted((a, b) => lastSeen(b) - lastSeen(a)).map((stop) => (
                <li key={stop.id} data-tour="stops" className="orbit-row !py-2">
                  {stop.sightings?.length > 0 ? (
                    <Stop stop={stop} now={now} isOpen={isOpen(stop.id)} onToggle={(open) => setOpen(stop.id, open)} />
                  ) : (
                    <EmptyStop stop={stop} />
                  )}
                </li>
              ))}
            </ul>
          )
        }
      </TransitGate>
    </Page>
  );
}

/** Which stops are open is kept in the address, as ?open=6&open=2, so it survives a reload and can be shared. */
function useOpenStops() {
  const [params, setParams] = useSearchParams();
  const isOpen = (id) => params.has('open', String(id));

  const setOpen = (id, open) => {
    if (open === isOpen(id)) return;
    const others = params.getAll('open').filter((other) => other !== String(id));
    const next = new URLSearchParams(params); // Keeps the rest, such as an open tip
    next.delete('open');
    for (const shown of open ? [...others, String(id)] : others) next.append('open', shown);
    setParams(next, { replace: true, preventScrollReset: true });
  };

  return { isOpen, setOpen };
}

function Stop({ stop, now, isOpen, onToggle }) {
  const [latest] = stop.sightings;

  // The space at the sides is inside the clipped area, so focus outlines are not cut off.
  return (
    <details open={isOpen} onToggle={(event) => onToggle(event.currentTarget.open)} className="orbit-details group -mx-2">
      <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 rounded-xl p-2 transition-colors duration-100 [-webkit-tap-highlight-color:transparent] active:bg-wash [@media(hover:hover)]:hover:bg-wash/60 [&::-webkit-details-marker]:hidden">
        <h2 className="orbit-h3 min-w-0 flex-1">{stop.name}</h2>
        <PiCaretDownBold aria-hidden="true" className="h-5 w-5 shrink-0 text-accent transition-transform duration-300 ease-orbit group-open:rotate-180 motion-reduce:transition-none" />
        <span className="flex basis-full flex-wrap items-center justify-between gap-x-3 gap-y-1 tabular-nums text-muted">
          <span>
            <span translate="no">{latest.plateNumber}</span> · {stop.hasMore ? `${stop.sightings.length}+ sightings` : plural(stop.sightings.length, 'sighting')}
          </span>
          <AgeBadge seenAt={latest.seenAt} now={now} />
        </span>
      </summary>
      <StopSightings stop={stop} now={now} isOpen={isOpen} />
    </details>
  );
}

function EmptyStop({ stop }) {
  return (
    <div className="flex flex-col gap-1 py-2">
      <h2 className="orbit-h3">{stop.name}</h2>
      {/* A phone that has not refreshed since the update has stops saved without their sightings. */}
      <p className="text-muted">{stop.sightings ? 'No sightings yet' : 'Connect to the internet once to download sightings.'}</p>
    </div>
  );
}
