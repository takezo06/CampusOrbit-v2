const WHEELS = [26, 92];

/** An ikot jeep facing right. Its wheels turn by --wheel, an angle set by whatever moves the jeep. */
export default function Jeep({ className = '' }) {
  return (
    <svg viewBox="0 0 120 58" aria-hidden="true" className={`orbit-jeep ${className}`}>
      <path d="M14 6V2h58v4M28 2v4M43 2v4M58 2v4" className="fill-none stroke-[#d2d2d7]" strokeWidth="2" />
      <path d="M7 5h76a4 4 0 0 1 4 4l5 16h15a8 8 0 0 1 8 8v14H5V9a4 4 0 0 1 2-4z" className="fill-white" />
      {[11, 28, 45].map((x) => (
        <rect key={x} x={x} y="11" width="14" height="12" rx="2" className="fill-[#1d1d1f]" />
      ))}
      <path d="M64 11h17l4.5 14H64z" className="fill-[#1d1d1f]" />
      <path d="M5 28h109.5v10H5z" className="fill-maroon" />
      <text x="59" y="36" textAnchor="middle" fontSize="8.5" fontWeight="800" letterSpacing="2" className="fill-white">IKOT</text>
      <circle cx="110" cy="33" r="3.5" className="fill-white" />
      <path d="M103 43h15v5h-15zM2 43h8v5H2z" className="fill-[#d2d2d7]" />
      {WHEELS.map((x) => (
        <g key={x}>
          <path d={`M${x - 11.5} 46a11.5 11.5 0 0 1 23 0z`} className="fill-maroon" />
          <g className="orbit-wheel">
            <circle cx={x} cy="48" r="9" className="fill-[#1d1d1f]" />
            <circle cx={x} cy="48" r="5" className="fill-[#d2d2d7]" />
            <path d={`M${x - 5} 48h10M${x} 43v10`} className="stroke-[#1d1d1f]" strokeWidth="1.5" />
          </g>
        </g>
      ))}
    </svg>
  );
}
