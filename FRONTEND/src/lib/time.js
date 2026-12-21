/** Older sightings are shown as old, because the jeep has probably moved on. */
export const OLD_AFTER_MS = 30 * 60_000;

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

export const formatClock = (ms) => clock.format(ms);
export const formatDateTime = (ms) => dateAndClock.format(ms);

/** 8 becomes "8 AM", 13 becomes "1 PM". */
export function formatHour(hour) {
  return `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`;
}
