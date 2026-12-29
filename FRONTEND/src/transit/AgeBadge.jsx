import { OLD_AFTER_MS } from '@shared/rules';
import { PiClockBold, PiClockCounterClockwiseBold } from 'react-icons/pi';
import { formatAge } from '@/lib/time';

/** How long ago. Old sightings say so in words and have their own icon, so colour is not the only sign. ref: its element, to animate */
export default function AgeBadge({ ref, seenAt, now }) {
  const age = now - seenAt;
  const isOld = age >= OLD_AFTER_MS;
  const Icon = isOld ? PiClockCounterClockwiseBold : PiClockBold;

  return (
    <span ref={ref} className={isOld ? 'orbit-badge' : 'orbit-badge-fresh'}>
      <Icon aria-hidden="true" />
      {isOld && (
        <>
          <span>Old sighting</span>
          <span aria-hidden="true">·</span>
        </>
      )}
      <time dateTime={new Date(seenAt).toISOString()}>{formatAge(age)}</time>
    </span>
  );
}
