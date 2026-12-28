import { useTransit } from './useTransit';

/** Renders children(transit) once there are vehicles. Until then it says what is missing. */
export default function TransitGate({ children }) {
  const transit = useTransit();

  if (transit.status === 'loading') return <p className="orbit-card text-muted">Loading sightings…</p>;
  if (transit.status === 'empty') {
    return <p className="orbit-card text-muted">No sightings saved on this phone yet. Connect to the internet once to download them.</p>;
  }
  if (transit.vehicles.length === 0) return <p className="orbit-card text-muted">No vehicles are running in the pilot right now.</p>;
  return children(transit);
}
