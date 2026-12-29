import { useEffect, useRef, useState } from 'react';
import Jeep from '@/ui/Jeep';
import { createSpin } from './spin';

/**
 * A jeep driving round a small planet, with the team in orbit. Drag or flick it, tap a photo to
 * drive there, or tap the jeep for the next person. Whoever is at the top is named underneath.
 */
export default function OrbitScene({ team }) {
  const scene = useRef(null);
  const spin = useRef(null);
  const [front, setFront] = useState(0);
  const next = team[(front + 1) % team.length];

  useEffect(() => {
    spin.current = createSpin(scene.current, team.length, setFront);
    return () => spin.current.stop();
  }, [team]);

  return (
    <div className="flex flex-col items-center gap-2">
      <div ref={scene} role="group" aria-label="The team in orbit" className="orbit-scene">
        <div className="orbit-path" />
        <Planet />
        {team.map(({ name, role, photo, facePosition }, index) => (
          <button
            key={name}
            type="button"
            aria-label={`${name}, ${role}`}
            aria-pressed={index === front}
            onClick={() => spin.current.show(index)}
            className="orbit-member"
            style={{ '--at': `${(index * 360) / team.length}deg` }}
          >
            <img src={photo} alt="" width="160" height="160" draggable="false" className={`h-full w-full rounded-full object-cover ${facePosition}`} />
            <span aria-hidden="true" className="orbit-member-name">{name}</span>
          </button>
        ))}
        <button type="button" aria-label={`Drive to ${next.name}`} onClick={() => spin.current.next()} className="orbit-driver">
          <Jeep className="w-full" />
        </button>
      </div>

      <div key={front} className="orbit-arrive text-center">
        <p className="orbit-h2 font-bold">{team[front].name}</p>
        <p>{team[front].role}</p>
      </div>
      <p className="text-sm text-white/80">Spin the planet or tap the jeep.</p>
    </div>
  );
}

const TREES = [22, 52, 98, 142, 170, 218, 262, 292, 338];
const BUILDINGS = [{ at: 36, height: 26 }, { at: 78, height: 18 }, { at: 156, height: 30 }, { at: 198, height: 20 }, { at: 276, height: 28 }, { at: 318, height: 18 }];

/** Everything on the edge is drawn at the top, then turned into place. */
function Planet() {
  return (
    <svg viewBox="-100 -100 200 200" data-centre="" aria-hidden="true" className="orbit-planet">
      <g className="fill-white/70">
        {TREES.map((at) => (
          <g key={at} transform={`rotate(${at})`}>
            <path d="M-1.5-108h3v12h-3z" />
            <circle cy="-113" r="8" />
          </g>
        ))}
      </g>
      {BUILDINGS.map(({ at, height }) => (
        <g key={at} transform={`rotate(${at})`}>
          <path d={`M-11-96V${-98 - height}L0 ${-107 - height}L11 ${-98 - height}V-96z`} className="fill-white" />
          <path d={`M-6 ${-94 - height}h4v5h-4zM2 ${-94 - height}h4v5h-4z`} className="fill-maroon" />
        </g>
      ))}
      <circle r="100" className="fill-[#48484a]" />
      <circle r="92" strokeWidth="1.5" strokeDasharray="8 6.45" className="fill-none stroke-white/80" />
      <circle r="84" className="fill-white" />
      <g className="fill-[#ececf0]">
        <path d="M-60-28C-52-60-14-72 6-56S-4-34-18-22-66-4-60-28z" />
        <path d="M22-6C38-22 66-14 64 10S38 48 24 34 6 10 22-6z" />
        <path d="M-44 30C-30 18-6 32-8 48S-28 66-40 56-56 40-44 30z" />
      </g>
    </svg>
  );
}
