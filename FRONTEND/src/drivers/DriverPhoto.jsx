import { useState } from 'react';

/**
 * A driver's square photo, or the same drawing for everyone who has none. Always next to the driver's name, so
 * screen readers skip it. className sets its size and corners.
 */
export default function DriverPhoto({ src, className = '' }) {
  // The address that failed, not just that one did, so a new photo gets its own chance.
  const [failed, setFailed] = useState(null);
  const box = `block aspect-square shrink-0 overflow-hidden bg-maroon ${className}`;

  if (!src || src === failed) return <span className={box}><Placeholder /></span>;
  return (
    <span className={box}>
      {/* Without signal the photo may not load, although the driver's name is saved on the phone. */}
      <img src={src} alt="" width="640" height="640" onError={() => setFailed(src)} className="h-full w-full object-cover" />
    </span>
  );
}

/** A driver in a cap, on maroon. */
function Placeholder() {
  return (
    <svg viewBox="0 0 96 96" aria-hidden="true" className="h-full w-full">
      <path d="M0 0h96v96H0z" className="fill-maroon" />
      <circle cx="48" cy="44" r="38" fill="#fff" fillOpacity="0.1" />
      <path d="M10 100c0-19 15-29 38-29s38 10 38 29z" fill="#fff" />
      <path d="M36 72l12 13 12-13-3-3H39z" fill="#d2d2d7" />
      <path d="M40 58h16v13c0 4-3.5 7-8 7s-8-3-8-7z" fill="#b9805c" />
      <path d="M31 39h34v11c0 10-7 18-17 18s-17-8-17-18z" fill="#d39c76" />
      <path d="M29 38c0-13 7-21 19-21s19 8 19 21z" fill="#fff" />
      <path d="M29 32h38v6H29z" fill="#d2d2d7" />
      <path d="M25 38h46c0 5-10 7-23 7s-23-2-23-7z" fill="#1d1d1f" />
    </svg>
  );
}
