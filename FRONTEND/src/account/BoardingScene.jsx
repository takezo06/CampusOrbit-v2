import heroImage from '@/assets/hero.webp';
import Jeep from '@/ui/Jeep';

/** The campus, with a jeep that pulls up over the curve of its orbit and drives on when isLeaving. Only a picture. */
export default function BoardingScene({ isLeaving }) {
  return (
    <div aria-hidden="true" className="orbit-board-scene">
      <img src={heroImage} alt="" width="1600" height="800" className="absolute inset-0 h-full w-full object-cover object-[50%_30%]" />
      <div className="orbit-board-shade absolute inset-0" />
      <div className="orbit-board-ground" />
      <div data-leaving={isLeaving} className="orbit-board-jeep"><Jeep className="w-full" /></div>
    </div>
  );
}
