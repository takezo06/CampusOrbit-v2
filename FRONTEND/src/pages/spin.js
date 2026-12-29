const DRAG_THRESHOLD = 8; // Pixels before a press becomes a drag, so taps still work
const TURN_RESPONSE = 0.7; // Seconds a turn takes to nearly settle
const ARRIVAL_RESPONSE = 1.8;
const ARRIVAL_TURN = 220; // How far round the planet the jeep drives when the page opens
const COAST = 0.35; // Seconds a flick carries on for. A light flick reaches the next person and a slow nudge does not
const MAX_SPEED = 1200; // Degrees a second

const clamp = (value, limit) => Math.min(Math.max(value, -limit), limit);
const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

/**
 * Turns a scene whose items stand evenly around a circle, by drag, flick or request.
 * The scene reads --turn (an angle) and --speed (-1 to 1) in CSS. onFront gets the index of the item at the top.
 * Every movement starts from the turn and speed on screen, so it can be caught or redirected at any time.
 */
export function createSpin(scene, count, onFront) {
  const step = 360 / count;
  let turn = 0;
  let speed = 0; // Degrees a second
  let target = 0;
  let response = TURN_RESPONSE;
  let front = 0;
  let frame = 0;
  let last = 0;
  let press = null;
  let wasDragged = false;

  function draw() {
    scene.style.setProperty('--turn', `${turn.toFixed(2)}deg`);
    scene.style.setProperty('--speed', clamp(speed / 400, 1).toFixed(3));
    const index = ((Math.round(-turn / step) % count) + count) % count;
    if (index === front) return;
    front = index;
    onFront(index);
  }

  function halt() {
    cancelAnimationFrame(frame);
    frame = 0;
  }

  // A spring with no bounce of its own. A flick can still carry it a little past the target.
  function tick(now) {
    const seconds = Math.min(Math.max(now - last, 0) / 1000, 0.05);
    last = now;
    const pull = (2 * Math.PI) / response;
    const offset = turn - target;
    const drift = speed + pull * offset;
    const fade = Math.exp(-pull * seconds);
    turn = target + (offset + drift * seconds) * fade;
    speed = (speed - pull * drift * seconds) * fade;

    if (Math.abs(turn - target) < 0.05 && Math.abs(speed) < 1) {
      turn = target;
      speed = 0;
      frame = 0;
    } else {
      frame = requestAnimationFrame(tick);
    }
    draw();
  }

  function goTo(nextTarget, nextResponse = TURN_RESPONSE) {
    target = nextTarget;
    response = nextResponse;
    halt();
    if (prefersReducedMotion()) {
      turn = target;
      speed = 0;
      draw();
      return;
    }
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function onDown(event) {
    if (!event.isPrimary || event.button !== 0) return;
    wasDragged = false;
    halt();
    speed = 0;
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, isDrag: false, samples: [] };
  }

  function onMove(event) {
    if (press?.id !== event.pointerId) return;
    if (event.buttons === 0) {
      onEnd(event);
      return;
    }
    const dx = event.clientX - press.x;
    const dy = event.clientY - press.y;
    if (!press.isDrag) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      press.isDrag = true;
      wasDragged = true;
      scene.setPointerCapture(event.pointerId);
    } else {
      // The part of the movement that goes around the planet's centre, so what was grabbed stays under the finger.
      // Near the centre a small movement would be a huge turn, so the distance has a minimum.
      const box = scene.querySelector('[data-centre]').getBoundingClientRect();
      const x = press.x - (box.left + box.width / 2);
      const y = press.y - (box.top + box.height / 2);
      const distance = Math.max(Math.hypot(x, y), box.width / 2);
      turn += (((x * dy - y * dx) / distance ** 2) * 180) / Math.PI;
    }
    press.x = event.clientX;
    press.y = event.clientY;
    press.samples = [...press.samples.filter(({ at }) => event.timeStamp - at < 100), { at: event.timeStamp, turn }];
    draw();
  }

  function onEnd(event) {
    if (press?.id !== event.pointerId) return;
    const { isDrag, samples } = press;
    press = null;
    if (!isDrag) {
      goTo(target, response);
      return;
    }
    const recent = samples.filter(({ at }) => event.timeStamp - at < 100);
    const first = recent[0];
    const final = recent.at(-1);
    speed = final && final.at > first.at ? clamp(((final.turn - first.turn) / (final.at - first.at)) * 1000, MAX_SPEED) : 0;
    // Stop at the item nearest to where the flick would have coasted.
    goTo(Math.round((turn + speed * COAST) / step) * step);
  }

  // Letting go over a button after a drag must not press it. Keyboard clicks have no detail.
  function onClick(event) {
    if (!wasDragged || event.detail === 0) return;
    wasDragged = false;
    event.preventDefault();
    event.stopPropagation();
  }

  scene.addEventListener('pointerdown', onDown);
  scene.addEventListener('pointermove', onMove);
  // On the window, so a press that slips off the scene before it becomes a drag still ends.
  window.addEventListener('pointerup', onEnd);
  window.addEventListener('pointercancel', onEnd);
  scene.addEventListener('click', onClick, true);

  if (!prefersReducedMotion()) {
    turn = ARRIVAL_TURN;
    draw();
    goTo(0, ARRIVAL_RESPONSE);
  }

  return {
    /** Takes the shortest way round to an item. */
    show(index) {
      const base = -index * step;
      goTo(base + 360 * Math.round((turn - base) / 360));
    },
    /** Drives forward to the next item. Repeated calls add up. */
    next() {
      goTo((Math.round(target / step) - 1) * step);
    },
    stop() {
      halt();
      scene.removeEventListener('pointerdown', onDown);
      scene.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onEnd);
      window.removeEventListener('pointercancel', onEnd);
      scene.removeEventListener('click', onClick, true);
    },
  };
}
