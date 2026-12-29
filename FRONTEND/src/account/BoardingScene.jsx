import { useEffect, useRef } from 'react';
import heroImage from '@/assets/hero.webp';
import Jeep from '@/ui/Jeep';
import { prefersReducedMotion } from '@/ui/motion';

/** The campus, with a jeep that pulls up over the curve of its orbit and drives on when isLeaving. Only a picture. */
export default function BoardingScene({ isLeaving }) {
  const scene = useRef(null);
  useLook(scene);

  return (
    <div ref={scene} aria-hidden="true" className="orbit-board-scene">
      <div className="orbit-board-far">
        <img src={heroImage} alt="" width="1600" height="800" className="orbit-settle h-full w-full object-cover object-[50%_30%]" />
      </div>
      <div className="orbit-board-shade absolute inset-0" />
      <div className="orbit-board-ground" />
      <div className="orbit-board-near">
        <div data-leaving={isLeaving} className="orbit-board-jeep"><Jeep className="w-full" /></div>
      </div>
    </div>
  );
}

/**
 * On computers, tells arrival.css where the mouse is: --look-x and --look-y go from -1 to 1 across the window.
 * Only the scene listens to them, so Google's button beside it never moves.
 */
function useLook(scene) {
  useEffect(() => {
    const { style } = scene.current;
    let frame = 0;
    let look = { x: 0, y: 0 };

    const show = () => {
      frame = 0;
      style.setProperty('--look-x', look.x);
      style.setProperty('--look-y', look.y);
    };
    const lookAt = (x, y) => {
      if (!window.matchMedia?.('(hover: hover) and (min-width: 1024px)').matches || prefersReducedMotion()) return;
      look = { x, y };
      frame ||= requestAnimationFrame(show);
    };
    const onMove = ({ clientX, clientY }) =>
      lookAt((clientX / window.innerWidth) * 2 - 1, (clientY / window.innerHeight) * 2 - 1);
    const onLeave = () => lookAt(0, 0);

    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, [scene]);
}
