import { Hono } from 'hono';
import { z } from 'zod';
import { DRIVER_PHOTO_MAX_BYTES, NICKNAME_MAX } from '../../../../SHARED/rules';
import { DRIVER_COLUMNS, toDriver, type DriverRow } from '../../drivers';
import { ApiError, notFound, readBody, readId, type AppEnv } from '../../http';

type Row = DriverRow & { vehicleId: number };

const COLUMNS = `${DRIVER_COLUMNS}, vehicle_id AS vehicleId`;
const toAdminDriver = (row: Row) => ({ ...toDriver(row), vehicleId: row.vehicleId });

/** Base64 writes every 3 bytes as 4 characters. */
const PHOTO_MAX_CHARS = Math.ceil(DRIVER_PHOTO_MAX_BYTES / 3) * 4;
const TOO_LARGE = `must be at most ${DRIVER_PHOTO_MAX_BYTES / 1000} KB`;

/** Decided from the bytes alone, because everyone's browser will open this file. */
function imageType(binary: string): string | null {
  if (binary.startsWith('RIFF') && binary.startsWith('WEBP', 8)) return 'image/webp';
  if (binary.startsWith('\xff\xd8\xff')) return 'image/jpeg';
  return null;
}

const photo = z.string().max(PHOTO_MAX_CHARS, TOO_LARGE).transform((text, ctx) => {
  let binary = '';
  try {
    binary = atob(text);
  } catch {
    // Not base64, so not a picture either.
  }
  const type = imageType(binary);
  if (type && binary.length <= DRIVER_PHOTO_MAX_BYTES) {
    // A plain loop, because the free plan allows little computing for each request.
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return { type, bytes };
  }
  ctx.addIssue({ code: 'custom', message: type ? TOO_LARGE : 'must be a WebP or JPEG picture' });
  return z.NEVER;
});
const nickname = z.string().trim().min(1).max(NICKNAME_MAX);
const id = z.number().int().positive();

const added = z.object({ vehicleId: id, nickname, photo: photo.optional(), replaces: id.optional() });
const edited = z
  .object({ nickname, photo: photo.nullable() })
  .partial()
  .refine((sent) => sent.nickname !== undefined || sent.photo !== undefined, 'send at least one field to change');

export const drivers = new Hono<AppEnv>();

drivers.get('/', async (c) => {
  const rows = await c.env.DB.prepare(`SELECT ${COLUMNS} FROM drivers ORDER BY vehicle_id`).all<Row>();
  return c.json({ drivers: rows.results.map(toAdminDriver) });
});

drivers.post('/', async (c) => {
  const body = await readBody(c, added);
  const db = c.env.DB;

  const statements = [
    // Inserts nothing when there is no such vehicle.
    db.prepare(
      `INSERT INTO drivers (vehicle_id, nickname, photo, photo_type, photo_version)
       SELECT id, ?2, ?3, ?4, ?5 FROM vehicles WHERE id = ?1
       RETURNING ${COLUMNS}`,
    ).bind(body.vehicleId, body.nickname, body.photo?.bytes ?? null, body.photo?.type ?? null, body.photo ? 1 : 0),
  ];
  if (body.replaces !== undefined) {
    // Only a driver of this vehicle, so a list that is out of date cannot delete someone who has moved on.
    const old = 'SELECT id FROM drivers WHERE id = ?1 AND vehicle_id = ?2';
    statements.unshift(
      db.prepare(`DELETE FROM driver_ratings WHERE driver_id IN (${old})`).bind(body.replaces, body.vehicleId),
      db.prepare('DELETE FROM drivers WHERE id = ?1 AND vehicle_id = ?2').bind(body.replaces, body.vehicleId),
    );
  }

  // One batch, so when the insert fails the old driver and their ratings are still there.
  const results = await db.batch<Row>(statements).catch((err: unknown) => {
    if (err instanceof Error && err.message.includes('UNIQUE constraint failed')) {
      throw new ApiError(409, 'ALREADY_EXISTS', 'This vehicle already has a driver.');
    }
    throw err;
  });
  const row = results[results.length - 1]?.results[0];
  if (!row) throw new ApiError(422, 'UNKNOWN_VEHICLE', 'That vehicle does not exist.');
  return c.json(toAdminDriver(row), 201);
});

drivers.patch('/:id', async (c) => {
  const driverId = readId(c);
  const { nickname, photo } = await readBody(c, edited);
  const changes: string[] = [];
  const values: unknown[] = [];
  if (nickname !== undefined) {
    changes.push('nickname = ?');
    values.push(nickname);
  }
  if (photo !== undefined) {
    changes.push('photo = ?', 'photo_type = ?', 'photo_version = photo_version + 1');
    values.push(photo?.bytes ?? null, photo?.type ?? null);
  }
  const row = await c.env.DB.prepare(`UPDATE drivers SET ${changes.join(', ')} WHERE id = ? RETURNING ${COLUMNS}`)
    .bind(...values, driverId).first<Row>();
  if (!row) throw notFound();
  return c.json(toAdminDriver(row));
});

/** Really deletes, unlike vehicles and stops, so nothing is kept about someone who has left. */
drivers.delete('/:id', async (c) => {
  const driverId = readId(c);
  const [, deleted] = await c.env.DB.batch<{ id: number }>([
    c.env.DB.prepare('DELETE FROM driver_ratings WHERE driver_id = ?').bind(driverId),
    c.env.DB.prepare('DELETE FROM drivers WHERE id = ? RETURNING id').bind(driverId),
  ]);
  if (!deleted?.results.length) throw notFound();
  return c.json({ ok: true });
});
