/** Points for one report. Hidden reports lose them, so points are always summed from sightings. */
export const POINTS_PER_REPORT = 10;
/** Students earn at most this many points per Manila day. */
export const DAILY_POINTS_CAP = 100;
export const POINTS_PER_LEVEL = 100;
/**
 * The phone enforces 300 s between reports. The server asks for 270 s, so the
 * 30 s difference absorbs slow uploads that shift a report's time.
 */
export const MIN_GAP_MS = 270_000;
export const MAX_REPORT_AGE_MS = 86_400_000;
/** Old sightings can no longer be confirmed. */
export const CONFIRM_WINDOW_MS = 1_800_000;
export const RECENT_PER_VEHICLE = 5;
/** Manila is UTC+8 all year and has no daylight saving. */
export const MANILA_OFFSET_MS = 28_800_000;

const DAY_MS = 86_400_000;

/** Midnight in Manila at or before `ms`, as a UTC timestamp. */
export function manilaDayStart(ms: number): number {
  return Math.floor((ms + MANILA_OFFSET_MS) / DAY_MS) * DAY_MS - MANILA_OFFSET_MS;
}
