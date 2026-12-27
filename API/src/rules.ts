import { COOLDOWN_MS, REQUEST_TIMEOUT_MS } from '../../SHARED/rules';

/** Rules only the server applies. Rules the website also needs are in SHARED/rules.ts. */

export const DAY_MS = 86_400_000;

/** Points for one report. Hidden reports lose them, so points are always summed from sightings. */
export const POINTS_PER_REPORT = 10;
/** Students earn at most this many points per Manila day. */
export const DAILY_POINTS_CAP = 100;
/**
 * A slow upload shifts a report's time by up to the request timeout, so the server asks for a
 * little less than the cooldown the phone enforces. The extra 10 s is a safety margin.
 */
export const MIN_GAP_MS = COOLDOWN_MS - REQUEST_TIMEOUT_MS - 10_000;
export const MAX_REPORT_AGE_MS = DAY_MS;
export const RECENT_PER_VEHICLE = 5;
/** The website also uses these to recognise a student's own sighting, which they cannot confirm. */
export const RECENT_PER_STUDENT = 5;
/** A stop needs sightings in the same hour on this many different days to have a usual time. */
export const USUAL_TIMES_MIN_DAYS = 3;
/** Manila is UTC+8 all year and has no daylight saving. */
export const MANILA_OFFSET_MS = 28_800_000;

/** Midnight in Manila at or before `ms`, as a UTC timestamp. */
export function manilaDayStart(ms: number): number {
  return Math.floor((ms + MANILA_OFFSET_MS) / DAY_MS) * DAY_MS - MANILA_OFFSET_MS;
}
