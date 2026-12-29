import { useEffect, useId, useRef, useState } from 'react';
import { OLD_AFTER_MS } from '@shared/rules';
import { formatFullDateTime } from '@/lib/time';
import ErrorMessage from '@/ui/ErrorMessage';
import AgeBadge from './AgeBadge';
import Confirmations from './Confirmations';
import { useStopHistory } from './useStopHistory';

/** What is inside an open stop. */
export default function StopSightings({ stop, now, isOpen }) {
  const { sightings, hasMore, isLoadingMore, isWaiting, error, showMore } = useStopHistory(stop, isOpen);
  const [notice, setNotice] = useState('');
  const list = useRef(null);
  const button = useRef(null);
  // The last sighting listed when Show more was pressed.
  const lastShownId = useRef(null);
  const nameId = useId();

  // Show more moves down or disappears, so continue from the first new sighting. Not if the reader has moved on.
  useEffect(() => {
    if (lastShownId.current === null) return;
    const next = sightings.findIndex(({ id }) => id === lastShownId.current) + 1;
    if (next === 0 || next >= sightings.length) return;
    lastShownId.current = null;
    setNotice('More sightings loaded.');
    if ([button.current, document.body].includes(document.activeElement)) {
      list.current.querySelectorAll('h3')[next].focus({ preventScroll: true });
    }
  }, [sightings]);

  const onShowMore = () => {
    setNotice('');
    lastShownId.current = sightings.at(-1).id;
    showMore();
  };

  return (
    <div className="flex flex-col gap-3 px-2 pb-2">
      <span id={nameId} hidden>at {stop.name}</span>
      <ul ref={list} className="flex list-none flex-col p-0">
        {sightings.map((sighting) => <Sighting key={sighting.id} sighting={sighting} now={now} />)}
      </ul>
      {hasMore && (
        <>
          <button
            ref={button}
            type="button"
            onClick={onShowMore}
            // Not disabled, because that would drop keyboard focus.
            aria-disabled={isLoadingMore}
            // Every open stop has a button with the same name.
            aria-describedby={nameId}
            className="orbit-btn orbit-btn-secondary sm:self-start"
          >
            {isLoadingMore ? 'Loading…' : 'Show more'}
          </button>
          {!isWaiting && <ErrorMessage error={error} />}
        </>
      )}
      <p role="status" className={hasMore && isWaiting ? 'text-muted' : 'sr-only'}>
        {hasMore && isWaiting ? 'Older sightings will load when you’re back online.' : notice}
      </p>
    </div>
  );
}

function Sighting({ sighting, now }) {
  const { id, plateNumber, bodyNumber, seenAt, note, confirmations } = sighting;
  return (
    <li className="flex flex-col gap-1 border-t border-line py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        {/* tabIndex lets Show more move focus here. */}
        <h3 tabIndex={-1} translate="no" className="font-semibold tabular-nums">{plateNumber}</h3>
        <AgeBadge seenAt={seenAt} now={now} />
      </div>
      <p className="tabular-nums text-muted">
        Body no. {bodyNumber} · <span className="inline-block">{formatFullDateTime(seenAt)}</span>
      </p>
      {note && <p className="break-words">{note}</p>}
      <Confirmations sightingId={id} count={confirmations} isOld={now - seenAt >= OLD_AFTER_MS} />
    </li>
  );
}
