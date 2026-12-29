import { useLayoutEffect, useRef } from 'react';
import { play } from './motion';

const keyed = (list) => [...list.children].filter((child) => child.dataset.key);

/** Where each child stands in the list, without any movement it is in the middle of. */
function measure(list) {
  const isParent = (child) => child.offsetParent === list;
  return new Map(keyed(list).map((child) => [child.dataset.key, {
    x: child.offsetLeft - (isParent(child) ? 0 : list.offsetLeft),
    y: child.offsetTop - (isParent(child) ? 0 : list.offsetTop),
  }]));
}

/** How far a child is from its place, and how solid it is, while it is moving. */
function onScreen(child) {
  const { transform, opacity } = getComputedStyle(child);
  const { m41: x, m42: y } = transform && transform !== 'none' ? new DOMMatrixReadOnly(transform) : { m41: 0, m42: 0 };
  return { x, y, opacity: Number(opacity) };
}

/**
 * Glides the children of a list to their new places when order changes, and slides in new ones.
 * Nothing moves on the first render. A change during a movement carries on from what is on screen.
 * It owns the transform and opacity of those children. To animate something else on them, such as a card that
 * flips, use an element inside the child.
 * listRef: the list element; order: the keys in order. Each child has its key in data-key.
 */
export function useReorder(listRef, order) {
  const last = useRef({ list: null, places: null });
  const moving = useRef(new WeakMap());
  const key = JSON.stringify(order);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return undefined;
    const before = last.current.list === list ? last.current.places : null;
    const places = measure(list);
    last.current = { list, places };

    if (before) {
      const starts = keyed(list).map((child) => {
        const from = before.get(child.dataset.key);
        if (!from) return { child, keyframes: { transform: ['translateY(-24px)', 'none'], opacity: [0, 1] } };
        const to = places.get(child.dataset.key);
        const controls = moving.current.get(child);
        const now = controls ? onScreen(child) : { x: 0, y: 0, opacity: 1 };
        const x = from.x + now.x - to.x;
        const y = from.y + now.y - to.y;
        if (x === 0 && y === 0 && now.opacity === 1) {
          controls?.cancel();
          moving.current.delete(child);
          return null;
        }
        const keyframes = { transform: [`translate(${x}px, ${y}px)`, 'none'] };
        if (now.opacity < 1) keyframes.opacity = [now.opacity, 1];
        return { child, keyframes };
      });

      starts.filter(Boolean).forEach(({ child, keyframes }) => {
        moving.current.get(child)?.cancel();
        const controls = play(child, keyframes, { duration: 0.45 });
        if (!controls) return;
        moving.current.set(child, controls);
        controls.finished.then(() => {
          if (moving.current.get(child) !== controls) return;
          moving.current.delete(child);
          // Motion leaves its last values behind, which would stop .orbit-press from working.
          child.style.transform = '';
          child.style.opacity = '';
        });
      });
    }

    // A card that opens or a turned phone also moves the children, without a new order.
    if (!('ResizeObserver' in window)) return undefined;
    const observer = new ResizeObserver(() => {
      last.current = { list, places: measure(list) };
    });
    observer.observe(list);
    keyed(list).forEach((child) => observer.observe(child));
    return () => observer.disconnect();
  }, [listRef, key]);
}
