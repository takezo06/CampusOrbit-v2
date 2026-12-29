import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { PiQuestionBold } from 'react-icons/pi';
import { useLocation } from 'react-router-dom';
import { focusHeading } from '@/ui/focusHeading';
import { createPointer } from './pointer';
import { useRememberInvite } from './useInvite';
import { useTour } from './useTour';

/** The floating help button and the tip it or the tour shows. Hidden on admin pages by Layout. */
export default function Tour() {
  const tour = useTour();
  useRememberInvite();
  const helpButton = useRef(null);
  const { tip, isTour, close, openHelp } = tour;
  const [pointer] = useState(createPointer);

  useLayoutEffect(() => {
    if (!tip) pointer.forget();
  }, [tip, pointer]);

  function closeTip() {
    if (isTour) focusHeading();
    else helpButton.current.focus({ preventScroll: true });
    close();
  }

  return (
    <>
      <button
        ref={helpButton}
        type="button"
        aria-label="Help with this page"
        aria-expanded={Boolean(tip)}
        onClick={() => (tip ? closeTip() : openHelp())}
        className="orbit-help orbit-bar orbit-press"
      >
        <PiQuestionBold aria-hidden="true" className="h-6 w-6" />
      </button>
      {tip && <Tip key={tip.id} {...tour} pointer={pointer} onClose={closeTip} />}
    </>
  );
}

function Tip({ tip, number, count, isTour, isGuest, next, skipToSignUp, startTour, pointer, onClose }) {
  const id = useId();
  const card = useRef(null);
  const ring = useRef(null);
  const isLast = number === count;

  const { target } = tip;
  const { pathname: page } = useLocation();
  useLayoutEffect(
    () => pointer.pointAt({ target, page, tip: card.current, ring: ring.current }),
    [pointer, target, page],
  );

  useEffect(() => {
    // After Layout has moved focus to the new page's heading.
    const timer = setTimeout(() => card.current?.focus({ preventScroll: true }));
    return () => clearTimeout(timer);
  }, []);

  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') close.current();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <>
      <div ref={ring} aria-hidden="true" hidden className="orbit-tip-ring" />
      {/* Not modal: the page stays usable, so students can try what the tip describes. */}
      <div ref={card} role="dialog" aria-labelledby={`${id}-title`} aria-describedby={`${id}-text`} tabIndex={-1} className="orbit-tip">
        <div className="flex flex-col gap-1">
          {count > 1 && <p className="text-sm tabular-nums text-muted">{number} of {count}</p>}
          <h2 id={`${id}-title`} className="orbit-h3">{tip.title}</h2>
          <p id={`${id}-text`}>{tip.text}</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {isTour && (
            <button type="button" onClick={isGuest ? skipToSignUp : onClose} className="orbit-btn orbit-btn-quiet -ml-3 !px-3">
              {isGuest ? 'Skip to sign up' : 'Skip'}
            </button>
          )}
          {!isTour && isLast && isGuest && (
            <button type="button" onClick={startTour} className="orbit-btn orbit-btn-quiet -ml-3 !px-3">Take the tour</button>
          )}
          <button type="button" onClick={isLast ? onClose : next} className="orbit-btn orbit-btn-primary ml-auto">
            {!isLast && 'Next'}
            {isLast && (isTour && isGuest ? 'Try it' : 'Got it')}
          </button>
        </div>
      </div>
    </>
  );
}
