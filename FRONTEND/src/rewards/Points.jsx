/** Points just earned, such as "+10 points". They land with a small bounce. */
export default function Points({ earned, className = '' }) {
  return <span className={`orbit-points font-semibold tabular-nums text-fresh ${className}`}>+{earned} points</span>;
}
