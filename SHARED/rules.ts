/** Rules that the website and the API must agree on. Both import this file, so a change here reaches both. */

const MINUTE_MS = 60_000;
export const DAY_MS = 86_400_000;
/** Manila is UTC+8 all year and has no daylight saving. */
export const MANILA_OFFSET_MS = 28_800_000;

/** Midnight in Manila at or before `ms`, as a UTC timestamp. */
export function manilaDayStart(ms: number): number {
  return Math.floor((ms + MANILA_OFFSET_MS) / DAY_MS) * DAY_MS - MANILA_OFFSET_MS;
}

/** Only accounts at this domain can sign in. */
export const EMAIL_DOMAIN = 'up.edu.ph';

/** Wait between two reports by the same student. */
export const COOLDOWN_MS = 5 * MINUTE_MS;
/** The website gives up on a request after this long. The API allows for it when it checks the cooldown. */
export const REQUEST_TIMEOUT_MS = 20_000;
/** After this a sighting is shown as old and can no longer be confirmed, because the jeep has probably moved on. */
export const OLD_AFTER_MS = 30 * MINUTE_MS;

/** Points for one report. Hidden reports lose them, so points are always summed, never stored as a total. */
export const POINTS_PER_REPORT = 10;
/** Points for confirming someone else's sighting. */
export const POINTS_PER_CONFIRM = 2;
/** Points for the student whose sighting reaches BACKED_UP_AT confirmations. Once per sighting. */
export const BACKED_UP_POINTS = 5;
export const BACKED_UP_AT = 2;
/** Students earn at most this many points per Manila day, from everything together. */
export const DAILY_POINTS_CAP = 100;
/** The most of those that can come from confirming. */
export const DAILY_CONFIRM_POINTS = 20;

export const POINTS_PER_LEVEL = 100;
/** Names for levels, lowest first. A student has the last one whose level they have reached. */
export const RANKS = [
  { level: 1, name: 'Pasahero' },
  { level: 2, name: 'Suki' },
  { level: 5, name: 'Barker' },
  { level: 10, name: 'Konduktor' },
  { level: 20, name: 'Tsuper' },
] as const;

/** How many of its own thing each badge needs. The API counts them, and the website names them. */
export const BADGES = [
  { id: 'first', need: 1 }, // Reports
  { id: 'regular', need: 25 }, // Reports
  { id: 'loop', need: 8 }, // Different stops reported from
  { id: 'early', need: 1 }, // Reports seen from 04:00 up to 07:00 in Manila
  { id: 'backed', need: 5 }, // Own sightings with BACKED_UP_AT confirmations or more
  { id: 'eyes', need: 25 }, // Confirmations that earned points
] as const;

/** A new type also needs a migration, because the database checks these, and a label in AdminVehicles.jsx. */
export const VEHICLE_TYPES = ['ikot', 'toda'] as const;

export const NOTE_MAX = 200;
export const DESCRIPTION_MAX = 200;
export const LATITUDE_MAX = 90;
export const LONGITUDE_MAX = 180;

/** What a ride may cost, in whole pesos. The database checks the same limits. */
export const FARE_MIN = 1;
export const FARE_MAX = 1000;

/** Drivers and their ratings. */
export const NICKNAME_MAX = 30;
export const MAX_STARS = 5;
export const COMMENT_MAX = 200;
/** Only good things: a complaint belongs in the comment. The database stores the ids, so never change or reuse one. */
export const DRIVER_TAGS = [
  { id: 'safe', label: 'Safe driver' },
  { id: 'friendly', label: 'Friendly' },
  { id: 'smooth', label: 'Smooth ride' },
  { id: 'clean', label: 'Clean jeep' },
  { id: 'helpful', label: 'Helpful' },
] as const;
/** Photos are square. The website shrinks them to this many pixels, and the API checks the size of the file. */
export const DRIVER_PHOTO_SIZE = 640;
export const DRIVER_PHOTO_MAX_BYTES = 150_000;
