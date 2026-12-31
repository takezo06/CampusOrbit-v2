import { PiCaretRightBold } from 'react-icons/pi';
import { Link } from 'react-router-dom';
import { useTransit } from '@/transit/useTransit';
import Section from '@/ui/Section';
import DriverPhoto from './DriverPhoto';
import Score from './Score';

/** Everyone who drives a jeep that is on the route, for Home. Nothing at all while there is nobody to show. */
export default function DriversSection() {
  const { vehicles } = useTransit();
  const driven = vehicles.filter(({ driver }) => driver); // Undefined in what older versions saved
  if (driven.length === 0) return null;

  return (
    <Section title="Drivers">
      <ul className="grid list-none gap-4 p-0 md:grid-cols-2">
        {driven.map(({ id, plateNumber, bodyNumber, driver }) => (
          <li key={id} className="min-w-0">
            <Link to={`/drivers/${driver.id}`} className="orbit-card orbit-press flex h-full items-center gap-4 [-webkit-tap-highlight-color:transparent]">
              <DriverPhoto src={driver.photoUrl} className="w-20 rounded-2xl md:w-28" />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <h3 className="orbit-h2 md:text-2xl">{driver.nickname}</h3>
                <Score driver={driver} />
                <span className="tabular-nums text-muted"><span translate="no">{plateNumber}</span>, body no. {bodyNumber}</span>
              </span>
              <PiCaretRightBold aria-hidden="true" className="h-5 w-5 shrink-0 text-accent" />
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
