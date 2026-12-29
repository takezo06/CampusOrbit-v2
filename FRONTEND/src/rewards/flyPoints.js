import { play, prefersReducedMotion } from '@/ui/motion';

const FLIGHT = 0.7; // Seconds
const LIFT = 56; // How far above the higher end the points are thrown, in pixels
const FAR = 200; // From here on, such as to the header, there is no room to throw them higher than that

/** Where points leave from or land. Ask before the element goes. */
export function placeOf(element) {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2 };
}

/**
 * Throws "+10" from a place on screen to the link to My account, or back again. Only decoration: the pill
 * also says it in words.
 */
export function flyPoints(points, place, { isBack = false } = {}) {
  // The tab bar and the header both have one, and CSS hides one of them.
  const target = [...document.querySelectorAll('[data-points-target]')].find((link) => link.offsetWidth > 0);
  if (!target || prefersReducedMotion()) return;

  const ends = [place, placeOf(target)];
  const [from, to] = isBack ? ends.reverse() : ends;
  const x = to.x - from.x;
  const y = to.y - from.y;
  const midway = Math.abs(y) > FAR ? y * 0.6 : Math.min(0, y) - LIFT;

  // Sideways on the outer element and up and down on the inner one, which together make a curve.
  const coin = document.createElement('div');
  const label = document.createElement('span');
  coin.className = 'orbit-coin';
  coin.setAttribute('aria-hidden', 'true');
  coin.style.left = `${from.x}px`;
  coin.style.top = `${from.y}px`;
  label.textContent = `+${points}`;
  coin.append(label);
  document.body.append(coin);

  play(coin, { transform: ['translateX(0px)', `translateX(${x}px)`] }, { duration: FLIGHT, ease: [0.45, 0, 0.55, 1] });
  play(label, {
    transform: ['translate(-50%, -50%) scale(0.6)', `translate(-50%, calc(-50% + ${midway}px)) scale(1)`, `translate(-50%, calc(-50% + ${y}px)) scale(0.6)`],
    opacity: [1, 1, isBack ? 0 : 1],
  }, { duration: FLIGHT, times: [0, 0.45, 1], ease: [[0.2, 0.6, 0.4, 1], [0.6, 0, 0.8, 0.4]] });

  // Not when the animation says it finished, because one that is cancelled never does.
  setTimeout(() => {
    coin.remove();
    if (isBack) return;
    play(target, { transform: ['scale(1)', 'scale(1.12)', 'scale(1)'] }, { duration: 0.4 });
    // What Motion leaves behind would stop .orbit-press from working.
    setTimeout(() => {
      target.style.transform = '';
    }, 450);
  }, FLIGHT * 1000);
}
