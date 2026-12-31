const FOCUSABLE = 'a[href], button, input, select, textarea, summary, [tabindex]';

/**
 * During a transition the browser shows pictures, and a tap would hit nothing. So a press ends it early,
 * and a click that still missed goes to what is there now.
 */
export function letTapsThrough(transition) {
  const root = document.documentElement;
  const onClick = (event) => {
    if (event.target !== root) return;
    const target = document.elementFromPoint(event.clientX, event.clientY);
    if (!target || target === root) return;
    // A real press would have moved the focus too, for example into a text field.
    (target.closest('label')?.control ?? target.closest(FOCUSABLE))?.focus({ preventScroll: true });
    target.dispatchEvent(new MouseEvent('click', event));
  };
  const onPress = () => {
    transition.skipTransition();
    // Only for this press: not once it becomes a scroll, and not for the next one.
    const press = new AbortController();
    const options = { capture: true, signal: press.signal };
    window.addEventListener('click', (click) => {
      press.abort();
      onClick(click);
    }, options);
    window.addEventListener('pointercancel', () => press.abort(), options);
    window.addEventListener('pointerdown', () => press.abort(), options);
  };
  const stop = () => window.removeEventListener('pointerdown', onPress);
  window.addEventListener('pointerdown', onPress);
  transition.finished.then(stop, stop);
}
