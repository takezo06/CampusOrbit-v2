import { prefersReducedMotion } from '@/ui/motion';
import { createGlide } from './glide';

const RING = 8; // Space between the ring and what it surrounds
const GAP = RING + 12; // Between a tip and what it points at: room for the ring and the arrow
const EDGE = 16;
const HEADER = 76;
const ARRIVAL_MS = 200; // How long a tip takes to fade in

/**
 * Scrolls the page to goal with the same spring as the ring and tip, so together they go straight to where
 * the target ends up. Stops when the reader scrolls.
 */
function createScroll(goal, now) {
  const glide = createGlide();
  let at = window.scrollY;
  let isStopped = false;
  glide.follow({ top: at }, now);
  glide.follow({ top: goal }, now, true);

  const stop = () => {
    isStopped = true;
  };
  window.addEventListener('wheel', stop, { passive: true });
  window.addEventListener('touchstart', stop, { passive: true });

  return {
    /** Scrolls on. Returns 'moving', 'done' or 'stopped'. */
    step(time) {
      if (isStopped || Math.abs(window.scrollY - at) > 1) return 'stopped';
      const { top } = glide.follow({ top: goal }, time);
      window.scrollTo({ top, behavior: 'instant' });
      at = window.scrollY;
      return top === goal ? 'done' : 'moving';
    },
    /** How far the page still has to go. */
    left: () => goal - window.scrollY,
    end() {
      window.removeEventListener('wheel', stop);
      window.removeEventListener('touchstart', stop);
    },
  };
}

/**
 * Keeps a tip beside a part of the page, with a ring around that part. It remembers where both are,
 * so that the next tip on the same page glides from there.
 */
export function createPointer() {
  let last = null; // { page, side, tip, ring }

  return {
    /** After this the next tip starts at its target. */
    forget() {
      last = null;
    },

    /**
     * Points at the part marked data-tour={target} until the returned function is called.
     * Measured on every frame, because sightings load, cards open and the page scrolls.
     * With nothing to point at, the tip rests at the bottom of the screen, where CSS puts it.
     */
    pointAt({ target, page, tip, ring }) {
      const isNext = last?.page === page && last.tip.isShown();
      if (!isNext) last = { page, side: 'none', tip: createGlide(), ring: createGlide() };
      if (isNext && !prefersReducedMotion()) tip.dataset.glide = '';
      const shown = last;

      let frame;
      let scroll = null;
      let hasLooked = false; // Only scrolls to a target once
      let isNewTarget = true;
      let started = null;

      function endScroll() {
        scroll?.end();
        scroll = null;
      }

      function place(now) {
        frame = requestAnimationFrame(place);
        const state = scroll?.step(now);
        if (state === 'stopped') isNewTarget = true; // The place to go to is now where the target already is.
        if (state && state !== 'moving') endScroll();

        const { offsetHeight: height, offsetWidth: width, offsetLeft: restLeft } = tip;
        const floor = window.innerHeight - parseFloat(getComputedStyle(tip).bottom);
        const box = target && document.querySelector(`[data-tour="${target}"]`)?.getBoundingClientRect();
        const isShown = Boolean(box?.width);
        ring.hidden = !isShown;

        let side = 'none';
        let left = restLeft;
        let top = floor - height;
        if (isShown) {
          // Where the top of the target is once the page has scrolled.
          let boxTop = box.top - (scroll?.left() ?? 0);
          const fitsBelow = () => boxTop >= HEADER && boxTop + box.height + GAP + height <= floor;
          const fitsAbove = () => boxTop - GAP - height >= HEADER && boxTop + box.height <= floor;
          const around = (y) => ({ left: box.left - RING, top: y - RING, width: box.width + 2 * RING, height: box.height + 2 * RING });

          if (!hasLooked && !fitsBelow() && !fitsAbove()) {
            const end = document.documentElement.scrollHeight - window.innerHeight;
            const goal = Math.round(Math.max(0, Math.min(window.scrollY + box.top - HEADER - EDGE, end)));
            boxTop -= goal - window.scrollY;
            // A ring that has just appeared is on its target and scrolls along with it.
            if (!shown.ring.isShown()) shown.ring.follow(around(box.top), now);
            if (prefersReducedMotion()) window.scrollTo({ top: goal, behavior: 'instant' });
            else scroll = createScroll(goal, now);
            isNewTarget = true;
          }
          hasLooked = true;

          if (fitsBelow()) {
            side = 'below';
            top = boxTop + box.height + GAP;
          } else if (fitsAbove()) {
            side = 'above';
            top = boxTop - GAP - height;
          }
          left = Math.max(EDGE, Math.min(box.left + box.width / 2 - width / 2, document.documentElement.clientWidth - width - EDGE));

          const outline = shown.ring.follow(around(boxTop), now, isNewTarget);
          Object.assign(ring.style, {
            transform: `translate(${outline.left}px, ${outline.top}px)`, width: `${outline.width}px`, height: `${outline.height}px`,
          });
        } else {
          shown.ring.hide();
        }

        // On a new page the target often loads just after the tip. While the tip still fades in, it goes straight there.
        started ??= now;
        if (!isNext && side !== shown.side && now - started < ARRIVAL_MS) shown.tip.hide();
        // Another side is another place to go to. Otherwise the tip stays with a target that moves.
        const card = shown.tip.follow({ left: Math.round(left), top: Math.round(top) }, now, isNewTarget || side !== shown.side);
        isNewTarget = false;
        shown.side = side;
        tip.dataset.side = side;
        tip.style.transform = `translate(${card.left - restLeft}px, ${card.top - (floor - height)}px)`;
        if (isShown) tip.style.setProperty('--arrow', `${Math.max(24, Math.min(box.left + box.width / 2 - card.left, width - 24))}px`);
      }

      // At once, or the next tip could show for a moment where CSS puts it. A new page still has to scroll to its top.
      if (isNext) place(performance.now());
      else frame = requestAnimationFrame(place);

      return () => {
        cancelAnimationFrame(frame);
        endScroll();
      };
    },
  };
}
