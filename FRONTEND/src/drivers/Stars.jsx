import { MAX_STARS } from '@shared/rules';
import { PiStarFill } from 'react-icons/pi';

const Row = ({ className }) => (
  <span className={`flex w-max ${className}`}>
    {Array.from({ length: MAX_STARS }, (_, index) => <PiStarFill key={index} className="h-[1em] w-[1em] shrink-0" />)}
  </span>
);

/** Filled up to value, also partly. Only a picture: say the number in words beside it. className sets the size of the text. */
export default function Stars({ value, className = '' }) {
  return (
    <span aria-hidden="true" className={`relative inline-block leading-none ${className}`}>
      <Row className="text-line" />
      <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${(value / MAX_STARS) * 100}%` }}>
        <Row className="text-accent" />
      </span>
    </span>
  );
}
