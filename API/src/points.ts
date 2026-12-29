import { DAILY_CONFIRM_POINTS, DAILY_POINTS_CAP, DAY_MS, OLD_AFTER_MS } from '../../SHARED/rules';

/**
 * SQL for what a student earned in the Manila day that starts at `day`. Reports count towards the day
 * the jeep was seen, confirmations and bonuses towards the day they were made. Hidden sightings
 * count too, because they still use up the limits. `user` and `day` are SQL, never input.
 */
export const confirmPointsOnDay = (user: string, day: string) =>
  `(SELECT COALESCE(SUM(points), 0) FROM confirmations
    WHERE user_id = ${user} AND created_at >= ${day} AND created_at < ${day} + ${DAY_MS})`;

// A sighting can only be confirmed until it is old, so one seen well before the day earned no bonus in it.
// CROSS JOIN makes SQLite start from the student's few sightings.
export const pointsOnDay = (user: string, day: string) =>
  `((SELECT COALESCE(SUM(points), 0) FROM sightings
     WHERE user_id = ${user} AND seen_at >= ${day} AND seen_at < ${day} + ${DAY_MS})
    + ${confirmPointsOnDay(user, day)}
    + (SELECT COALESCE(SUM(b.author_points), 0) FROM sightings own CROSS JOIN confirmations b ON b.sighting_id = own.id
       WHERE own.user_id = ${user} AND own.seen_at >= ${day} - ${OLD_AFTER_MS}
         AND b.created_at >= ${day} AND b.created_at < ${day} + ${DAY_MS}))`;

/** SQL for an award of `points`, cut to what the student has left of the daily limit. */
export const cutToDay = (points: number, user: string, day: string) =>
  `MAX(0, MIN(${points}, ${DAILY_POINTS_CAP} - ${pointsOnDay(user, day)}))`;

/** The same for confirming, which has a smaller limit of its own as well. */
export const cutToConfirmDay = (points: number, user: string, day: string) =>
  `MAX(0, MIN(${points}, ${DAILY_CONFIRM_POINTS} - ${confirmPointsOnDay(user, day)}, ${DAILY_POINTS_CAP} - ${pointsOnDay(user, day)}))`;
