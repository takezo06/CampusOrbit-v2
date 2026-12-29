import { useEffect, useRef, useState } from 'react';
import { POINTS_PER_REPORT } from '@shared/rules';
import { PiCheckBold } from 'react-icons/pi';
import { flyPoints, placeOf } from '@/rewards/flyPoints';
import Points from '@/rewards/Points';
import { useTransit } from '@/transit/useTransit';
import { focusHeading } from '@/ui/focusHeading';
import { UNDO_MS, undoLeft, undoReport } from './outbox';
import { useOutbox, useSendReports } from './useReports';

/** After a report: says so and offers Undo until the ring runs out, then sends it. Needs a signed-in student. */
export default function ReportPill({ userId }) {
  const { waiting } = useOutbox(userId);
  const { isOffline } = useTransit();
  const send = useSendReports();
  const [endedId, setEndedId] = useState('');
  const pill = useRef(null);
  const message = useRef(null);
  const flownId = useRef('');

  // Only one report can be undone at a time, because of the wait between reports.
  const newest = waiting[0];
  const held = newest?.holdUntil && newest.id !== endedId ? newest : undefined;
  const id = held?.id;
  const left = held ? undoLeft(held) : 0;
  const isShown = left > 0;
  // A report saved by an older version has no promise with it.
  const points = held?.points ?? POINTS_PER_REPORT;
  const wasJustMade = left > UNDO_MS - 1000; // And not found on the phone when the app was opened again

  useEffect(() => {
    if (!id) return undefined;
    const timer = setTimeout(() => {
      if (pill.current?.contains(document.activeElement)) focusHeading();
      setEndedId(id);
      send();
    }, left);
    return () => clearTimeout(timer);
    // left shrinks on every render, and the timer must not start again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, send]);

  // Reporting disables the report button, which drops focus. From here, Undo is the next Tab.
  useEffect(() => {
    if (isShown) pill.current.focus({ preventScroll: true });
  }, [id, isShown]);

  useEffect(() => {
    if (!wasJustMade || points === 0 || flownId.current === id) return;
    flownId.current = id;
    flyPoints(points, placeOf(message.current));
  }, [id, points, wasJustMade]);

  if (!isShown) return null;

  async function undo() {
    const place = placeOf(message.current); // Gone once the report is
    focusHeading();
    if ((await undoReport(id)) && points > 0) flyPoints(points, place, { isBack: true });
  }

  return (
    <div
      key={id}
      ref={pill}
      role="status"
      tabIndex={-1}
      className="orbit-pill orbit-bar"
    >
      <span className="relative flex h-10 w-10 shrink-0 items-center justify-center text-fresh">
        {/* The ring empties while there is time to undo. */}
        <svg aria-hidden="true" viewBox="0 0 40 40" className="absolute inset-0 -rotate-90">
          <circle cx="20" cy="20" r="18" fill="none" strokeWidth="3" className="stroke-line" />
          <circle
            cx="20" cy="20" r="18" fill="none" strokeWidth="3" strokeLinecap="round" pathLength="1" strokeDasharray="1"
            className="orbit-countdown stroke-current"
            // A negative delay starts it part way, when the app was reopened in the meantime.
            style={{ animationDuration: `${UNDO_MS}ms`, animationDelay: `${left - UNDO_MS}ms` }}
          />
        </svg>
        <PiCheckBold aria-hidden="true" className="h-5 w-5" />
      </span>
      <p ref={message} className="min-w-0 flex-1 leading-tight">
        <span className="block font-semibold">Sighting reported</span>{' '}
        {points > 0 ? <Points earned={points} className="block text-sm" /> : <span className="block text-sm">Daily points reached</span>}{' '}
        {isOffline && <span className="block text-sm">It will be sent when you have signal.</span>}
      </p>
      <button type="button" onClick={undo} className="orbit-btn orbit-btn-quiet !rounded-full">Undo</button>
    </div>
  );
}
