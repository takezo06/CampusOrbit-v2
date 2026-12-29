import { useEffect, useId, useRef } from 'react';
import { PiQuestionBold } from 'react-icons/pi';
import { focusHeading } from '@/ui/focusHeading';
import { useTour } from './useTour';

const RING = 8; // Space between the ring and what it surrounds
const GAP = RING + 12; // Between a tip and what it points at: room for the ring and the arrow
const EDGE = 16;
const HEADER = 76;

/** The floating help button and the tip it or the tour shows. Hidden on admin pages by Layout. */
export default function Tour() {
  const tour = useTour();
  const helpButton = useRef(null);
  const { tip, isTour, close, openHelp } = tour;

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
      {tip && <Tip key={tip.id} {...tour} onClose={closeTip} />}
    </>
  );
}

function Tip({ tip, number, count, isTour, isGuest, next, skipToSignUp, startTour, onClose }) {
  const id = useId();
  const card = useRef(null);
  const ring = useRef(null);
  const isLast = number === count;
  usePointAt(tip.target, card, ring);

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

/**
 * Keeps the tip beside the part of the page marked data-tour={target}, with a ring around that part.
 * Measured on every frame while a tip is open, because sightings load, cards open and the page scrolls.
 * With nothing to point at, the tip rests at the bottom of the screen, where CSS puts it.
 */
function usePointAt(target, card, ring) {
  useEffect(() => {
    let frame;
    let hasScrolled = false;

    function place() {
      frame = requestAnimationFrame(place);
      const tip = card.current;
      const outline = ring.current;
      if (!tip || !outline) return;
      const box = target && document.querySelector(`[data-tour="${target}"]`)?.getBoundingClientRect();
      const isShown = Boolean(box?.width);
      outline.hidden = !isShown;
      if (!isShown) {
        tip.dataset.side = 'none';
        tip.style.transform = '';
        tip.style.left = '';
        return;
      }

      const { offsetHeight: height, offsetWidth: width } = tip;
      const floor = window.innerHeight - parseFloat(getComputedStyle(tip).bottom);
      const fitsBelow = box.top >= HEADER && box.bottom + GAP + height <= floor;
      const fitsAbove = box.top - GAP - height >= HEADER && box.bottom <= floor;
      if (!fitsBelow && !fitsAbove && !hasScrolled) {
        const isCalm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        window.scrollBy({ top: box.top - HEADER - EDGE, behavior: isCalm ? 'auto' : 'smooth' });
      }
      hasScrolled = true;

      let side = 'none';
      let top = floor - height;
      if (fitsBelow) {
        side = 'below';
        top = box.bottom + GAP;
      } else if (fitsAbove) {
        side = 'above';
        top = box.top - GAP - height;
      }
      const centre = box.left + box.width / 2;
      const left = Math.max(EDGE, Math.min(centre - width / 2, document.documentElement.clientWidth - width - EDGE));
      tip.dataset.side = side;
      tip.style.left = `${left}px`;
      tip.style.transform = `translateY(${Math.round(top - (floor - height))}px)`;
      tip.style.setProperty('--arrow', `${Math.max(24, Math.min(centre - left, width - 24))}px`);
      Object.assign(outline.style, {
        top: `${box.top - RING}px`, left: `${box.left - RING}px`, width: `${box.width + 2 * RING}px`, height: `${box.height + 2 * RING}px`,
      });
    }

    frame = requestAnimationFrame(place);
    return () => cancelAnimationFrame(frame);
  }, [target, card, ring]);
}
