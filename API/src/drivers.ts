import type { DRIVER_TAGS } from '../../SHARED/rules';

export type TagId = (typeof DRIVER_TAGS)[number]['id'];

/** What everyone may know about a driver. */
export type Driver = { id: number; nickname: string; photoUrl: string | null; average: number | null; ratingCount: number };

export type DriverRow = {
  driverId: number; nickname: string; photoVersion: number; hasPhoto: number; ratingCount: number; ratingSum: number;
};

/** The columns of a DriverRow, for any query with the drivers table in it. Never the photo itself, which is large. */
export const DRIVER_COLUMNS = `drivers.id AS driverId, nickname, photo_version AS photoVersion, photo_type IS NOT NULL AS hasPhoto,
              rating_count AS ratingCount, rating_sum AS ratingSum`;

export const toDriver = (row: DriverRow): Driver => ({
  id: row.driverId,
  nickname: row.nickname,
  photoUrl: row.hasPhoto ? `/api/drivers/${row.driverId}/photo?v=${row.photoVersion}` : null,
  average: row.ratingCount ? Math.round((row.ratingSum / row.ratingCount) * 10) / 10 : null,
  ratingCount: row.ratingCount,
});

/**
 * Works out a driver's count and sum of stars again. Goes in the same batch as every change to their
 * ratings. They are stored because every open app asks for them twice a minute.
 */
export const recountRatings = (db: D1Database, driverId: number) =>
  db.prepare(
    `UPDATE drivers SET (rating_count, rating_sum) =
       (SELECT COUNT(*), COALESCE(SUM(stars), 0) FROM driver_ratings WHERE driver_id = ?1 AND hidden = 0)
     WHERE id = ?1`,
  ).bind(driverId);

/** Deletes everything a student rated. The averages come first, while it can still be seen which drivers they are. */
export const deleteRatingsOf = (db: D1Database, userId: string) => [
  db.prepare(
    `UPDATE drivers SET (rating_count, rating_sum) =
       (SELECT COUNT(*), COALESCE(SUM(stars), 0) FROM driver_ratings
        WHERE driver_id = drivers.id AND hidden = 0 AND user_id <> ?1)
     WHERE id IN (SELECT driver_id FROM driver_ratings WHERE user_id = ?1)`,
  ).bind(userId),
  db.prepare('DELETE FROM driver_ratings WHERE user_id = ?').bind(userId),
];
