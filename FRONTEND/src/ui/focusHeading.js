/**
 * Moves keyboard focus to the page's heading, or to the page itself while it has none. For when
 * the focused control is about to disappear, which would otherwise lose the reader's place.
 */
export function focusHeading() {
  const main = document.querySelector('main') ?? document.body;
  const target = main.querySelector('h1') ?? main;
  if (!target.hasAttribute('tabindex')) target.tabIndex = -1;
  target.focus({ preventScroll: true });
}
