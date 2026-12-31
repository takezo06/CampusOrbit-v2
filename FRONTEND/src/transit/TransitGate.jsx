import Reveal from '@/ui/Reveal';
import { RowBones } from '@/ui/Skeleton';
import { useTransit } from './useTransit';

/**
 * Renders children(transit) once sightings are saved on this phone and, unless told otherwise, there are vehicles. Until then it says what is missing.
 * label, skeleton, page: how their place is held until then, as in Reveal
 */
export default function TransitGate({ needsVehicles = true, label = 'Loading sightings…', skeleton = <RowBones />, page, children }) {
  const transit = useTransit();

  let content = null;
  if (transit.status === 'empty') {
    content = <p className="orbit-card text-muted">No sightings saved on this phone yet. Connect to the internet once to download them.</p>;
  } else if (transit.status === 'ready') {
    content = needsVehicles && transit.vehicles.length === 0
      ? <p className="orbit-card text-muted">No vehicles are running in the pilot right now.</p>
      : children(transit);
  }
  return <Reveal label={label} page={page} isReady={transit.status !== 'loading'} skeleton={skeleton}>{content}</Reveal>;
}
