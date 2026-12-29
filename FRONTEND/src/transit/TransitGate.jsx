import { useTransit } from './useTransit';

/** Renders children(transit) once sightings are saved on this phone and, unless told otherwise, there are vehicles. Until then it says what is missing. */
export default function TransitGate({ needsVehicles = true, children }) {
  const transit = useTransit();

  if (transit.status === 'loading') return <p className="orbit-card text-muted">Loading sightings…</p>;
  if (transit.status === 'empty') {
    return <p className="orbit-card text-muted">No sightings saved on this phone yet. Connect to the internet once to download them.</p>;
  }
  if (needsVehicles && transit.vehicles.length === 0) return <p className="orbit-card text-muted">No vehicles are running in the pilot right now.</p>;
  return children(transit);
}
