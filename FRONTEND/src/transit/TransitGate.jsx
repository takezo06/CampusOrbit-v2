import { SkeletonRows } from '@/ui/Skeleton';
import { useTransit } from './useTransit';

/**
 * Renders children(transit) once sightings are saved on this phone and, unless told otherwise, there are vehicles. Until then it says what is missing.
 * skeleton: what holds their place while they load for the first time
 */
export default function TransitGate({ needsVehicles = true, skeleton = <SkeletonRows label="Loading sightings…" />, children }) {
  const transit = useTransit();

  if (transit.status === 'loading') return skeleton;
  if (transit.status === 'empty') {
    return <p className="orbit-card text-muted">No sightings saved on this phone yet. Connect to the internet once to download them.</p>;
  }
  if (needsVehicles && transit.vehicles.length === 0) return <p className="orbit-card text-muted">No vehicles are running in the pilot right now.</p>;
  return children(transit);
}
