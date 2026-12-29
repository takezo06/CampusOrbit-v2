export function formatAge(ageMs) {
  const minutes = Math.floor(ageMs / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? '1 day ago' : `${days} days ago`;
}

const inManila = (options) => new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', ...options });
const clock = inManila({ hour: 'numeric', minute: '2-digit' });
const dateAndClock = inManila({ month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const fullDateAndClock = inManila({ dateStyle: 'medium', timeStyle: 'short' });

export const formatClock = (ms) => clock.format(ms);
export const formatDateTime = (ms) => dateAndClock.format(ms);
/** With the year, for sightings that may be very old. */
export const formatFullDateTime = (ms) => fullDateAndClock.format(ms);
