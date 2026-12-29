import { prefersReducedMotion } from '@/ui/motion';

const RESPONSE = 0.4; // Seconds a glide takes to nearly settle

/** One step of a spring without a bounce, for how far something is from its target. The same as in pages/spin.js. */
function settle(away, speed, seconds) {
  const pull = (2 * Math.PI) / RESPONSE;
  const drift = speed + pull * away;
  const fade = Math.exp(-pull * seconds);
  const nextAway = (away + drift * seconds) * fade;
  const nextSpeed = (speed - pull * drift * seconds) * fade;
  return Math.abs(nextAway) < 0.1 && Math.abs(nextSpeed) < 2 ? [0, 0] : [nextAway, nextSpeed];
}

/**
 * Numbers that stay on a target that may move at any time, and glide when they get another target.
 * Only the distance to the target is animated, so whatever the target does shows in the same frame.
 */
export function createGlide() {
  let shown = null;
  let away = {};
  let speed = {};
  let last = 0;

  return {
    isShown: () => shown !== null,
    hide() {
      shown = null;
    },
    /** How far a number still is from its target, and how fast that changes. */
    distance: (name) => ({ away: away[name], speed: speed[name] }),
    /** Hands over the distance and speed of a movement that ends here, such as a scroll the shown thing rode along with. */
    takeOver(name, distance) {
      away[name] += distance.away;
      speed[name] += distance.speed;
    },
    /** target: { top: 10, ... }, the same names every time. isNewTarget: glide there from what is on screen */
    follow(target, now, isNewTarget = false) {
      const seconds = Math.min(Math.max(now - last, 0) / 1000, 0.05);
      last = now;
      const isStart = !shown || (isNewTarget && prefersReducedMotion());
      const next = {};
      for (const [name, value] of Object.entries(target)) {
        if (isStart) [away[name], speed[name]] = [0, 0];
        else if (isNewTarget) away[name] = shown[name] - value;
        else [away[name], speed[name]] = settle(away[name], speed[name], seconds);
        next[name] = value + away[name];
      }
      shown = next;
      return shown;
    },
  };
}
