/** Rules that the website and the API must agree on. Both import this file, so a change here reaches both. */

const MINUTE_MS = 60_000;

/** Only accounts at this domain can sign in. */
export const EMAIL_DOMAIN = 'up.edu.ph';

/** Wait between two reports by the same student. */
export const COOLDOWN_MS = 5 * MINUTE_MS;
/** The website gives up on a request after this long. The API allows for it when it checks the cooldown. */
export const REQUEST_TIMEOUT_MS = 20_000;
/** After this a sighting is shown as old and can no longer be confirmed, because the jeep has probably moved on. */
export const OLD_AFTER_MS = 30 * MINUTE_MS;

export const POINTS_PER_LEVEL = 100;
/** Usual times are worked out from this many days of reports. */
export const USUAL_TIMES_DAYS = 28;

/** A new type also needs a migration, because the database checks these, and a label in AdminVehicles.jsx. */
export const VEHICLE_TYPES = ['ikot', 'toda'] as const;

export const NOTE_MAX = 200;
export const DESCRIPTION_MAX = 200;
export const LATITUDE_MAX = 90;
export const LONGITUDE_MAX = 180;
