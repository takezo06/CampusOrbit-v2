import { Hono } from 'hono';
import { z } from 'zod';
import { ApiError, readBody, readId, type AppEnv } from '../http';
import { adminOnly, isAdminEmail } from '../session';

const SIGHTINGS_PAGE = 50;
const USERS_PAGE = 50;

/** Plates are typed by hand, so "vfk 307" and "VFK307" must be the same vehicle. */
const plate = z
  .string()
  .transform((s) => s.replace(/\s+/g, '').toUpperCase())
  .pipe(z.string().min(2, 'must be 2 to 10 characters').max(10, 'must be 2 to 10 characters'));

const latitude = z.number().min(-90).max(90);
const longitude = z.number().min(-180).max(180);

const vehicleCreate = z.object({
  plateNumber: plate,
  bodyNumber: z.string().trim().min(1).max(10),
  type: z.enum(['ikot', 'toda']),
  isActive: z.boolean().default(true),
});

const vehiclePatch = z
  .object({
    plateNumber: plate.optional(),
    bodyNumber: z.string().trim().min(1).max(10).optional(),
    type: z.enum(['ikot', 'toda']).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, 'send at least one field to change');

const stopCreate = z
  .object({
    name: z.string().trim().min(1).max(60),
    description: z.string().trim().max(200).default(''),
    lat: latitude.nullable().default(null),
    lng: longitude.nullable().default(null),
    sortOrder: z.number().int().min(0),
    isActive: z.boolean().default(true),
  })
  .refine((s) => (s.lat === null) === (s.lng === null), {
    message: 'give both latitude and longitude, or neither',
    path: ['lat'],
  });

const stopPatch = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    description: z.string().trim().max(200).optional(),
    lat: latitude.nullable().optional(),
    lng: longitude.nullable().optional(),
    sortOrder: z.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((s) => Object.keys(s).length > 0, 'send at least one field to change')
  .refine(
    (s) => (s.lat === undefined) === (s.lng === undefined) && (s.lat === undefined || (s.lat === null) === (s.lng === null)),
    { message: 'give both latitude and longitude, or neither', path: ['lat'] },
  );

/** Fixed maps from request field to column. The SET clause is built only from these, never from request keys. */
const VEHICLE_COLUMNS = { plateNumber: 'plate_number', bodyNumber: 'body_number', type: 'type', isActive: 'is_active' } as const;
const STOP_COLUMNS = { name: 'name', description: 'description', lat: 'lat', lng: 'lng', sortOrder: 'sort_order', isActive: 'is_active' } as const;

/** Builds "UPDATE <table> SET a = ?, b = ?" with values bound, not interpolated. Booleans become 0 / 1. */
function updateStatement<C extends Record<string, string>>(table: string, columns: C, fields: Partial<Record<keyof C, unknown>>) {
  const entries = (Object.keys(fields) as Array<keyof C & string>).filter((k) => fields[k] !== undefined);
  const assignments = entries.map((k) => `${columns[k]!} = ?`).join(', ');
  const values = entries.map((k) => {
    const value = fields[k];
    return typeof value === 'boolean' ? (value ? 1 : 0) : value;
  });
  return { sql: `UPDATE ${table} SET ${assignments}`, values };
}

/** Turns a UNIQUE violation from D1 into a clear 409. Any other error is passed on unchanged. */
function uniqueViolation(message: string) {
  return (err: unknown): never => {
    if (err instanceof Error && err.message.includes('UNIQUE constraint failed')) {
      throw new ApiError(409, 'ALREADY_EXISTS', message);
    }
    throw err;
  };
}

type VehicleRow = { id: number; plateNumber: string; bodyNumber: string; type: 'ikot' | 'toda'; isActive: number };
type StopRow = { id: number; name: string; description: string; lat: number | null; lng: number | null; sortOrder: number; isActive: number };

const VEHICLE_SELECT = 'id, plate_number AS plateNumber, body_number AS bodyNumber, type, is_active AS isActive';
const STOP_SELECT = 'id, name, description, lat, lng, sort_order AS sortOrder, is_active AS isActive';

function vehicleJson(row: VehicleRow) {
  return { id: row.id, plateNumber: row.plateNumber, bodyNumber: row.bodyNumber, type: row.type, isActive: row.isActive === 1 };
}

function stopJson(row: StopRow) {
  return {
    id: row.id, name: row.name, description: row.description, lat: row.lat, lng: row.lng,
    sortOrder: row.sortOrder, isActive: row.isActive === 1,
  };
}

const notFound = () => new ApiError(404, 'NOT_FOUND', 'Not found.');

export const admin = new Hono<AppEnv>();

admin.use(adminOnly);

admin.get('/vehicles', async (c) => {
  const rows = await c.env.DB.prepare(`SELECT ${VEHICLE_SELECT} FROM vehicles ORDER BY type, body_number, id`).all<VehicleRow>();
  return c.json({ vehicles: rows.results.map(vehicleJson) });
});

admin.post('/vehicles', async (c) => {
  const body = await readBody(c, vehicleCreate);
  const row = await c.env.DB.prepare(
    `INSERT INTO vehicles (plate_number, body_number, type, is_active) VALUES (?, ?, ?, ?) RETURNING ${VEHICLE_SELECT}`,
  ).bind(body.plateNumber, body.bodyNumber, body.type, body.isActive ? 1 : 0)
    .first<VehicleRow>()
    .catch(uniqueViolation('Another vehicle already uses this plate number.'));
  if (!row) throw new Error('Vehicle insert returned no row.');
  return c.json(vehicleJson(row), 201);
});

admin.patch('/vehicles/:id', async (c) => {
  const id = readId(c);
  const body = await readBody(c, vehiclePatch);
  const { sql, values } = updateStatement('vehicles', VEHICLE_COLUMNS, body);
  const row = await c.env.DB.prepare(`${sql} WHERE id = ? RETURNING ${VEHICLE_SELECT}`)
    .bind(...values, id)
    .first<VehicleRow>()
    .catch(uniqueViolation('Another vehicle already uses this plate number.'));
  if (!row) throw notFound();
  return c.json(vehicleJson(row));
});

admin.get('/stops', async (c) => {
  const rows = await c.env.DB.prepare(`SELECT ${STOP_SELECT} FROM stops ORDER BY sort_order, id`).all<StopRow>();
  return c.json({ stops: rows.results.map(stopJson) });
});

admin.post('/stops', async (c) => {
  const body = await readBody(c, stopCreate);
  const row = await c.env.DB.prepare(
    `INSERT INTO stops (name, description, lat, lng, sort_order, is_active) VALUES (?, ?, ?, ?, ?, ?) RETURNING ${STOP_SELECT}`,
  ).bind(body.name, body.description, body.lat, body.lng, body.sortOrder, body.isActive ? 1 : 0)
    .first<StopRow>()
    .catch(uniqueViolation('A stop with this name already exists.'));
  if (!row) throw new Error('Stop insert returned no row.');
  return c.json(stopJson(row), 201);
});

admin.patch('/stops/:id', async (c) => {
  const id = readId(c);
  const body = await readBody(c, stopPatch);
  const { sql, values } = updateStatement('stops', STOP_COLUMNS, body);
  const row = await c.env.DB.prepare(`${sql} WHERE id = ? RETURNING ${STOP_SELECT}`)
    .bind(...values, id)
    .first<StopRow>()
    .catch(uniqueViolation('A stop with this name already exists.'));
  if (!row) throw notFound();
  return c.json(stopJson(row));
});

/** Sightings are paged by seenAt, so the page edge is the last row's seenAt. */
admin.get('/sightings', async (c) => {
  const raw = c.req.query('before');
  let before: number | null = null;
  if (raw !== undefined) {
    before = /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isSafeInteger(before)) throw new ApiError(422, 'VALIDATION', 'before: must be a whole number of milliseconds');
  }

  const rows = await c.env.DB.prepare(
    `SELECT s.id, v.plate_number AS plateNumber, st.name AS stopName, s.note, s.seen_at AS seenAt,
            s.received_at AS receivedAt, s.hidden,
            (SELECT COUNT(*) FROM confirmations cf WHERE cf.sighting_id = s.id) AS confirmations,
            s.user_id AS userId, u.name AS userName, u.email AS userEmail
     FROM sightings s
     JOIN vehicles v ON v.id = s.vehicle_id
     LEFT JOIN stops st ON st.id = s.stop_id
     LEFT JOIN users u ON u.id = s.user_id
     WHERE ?1 IS NULL OR s.seen_at < ?1
     ORDER BY s.seen_at DESC
     LIMIT ?2`,
  ).bind(before, SIGHTINGS_PAGE + 1).all<{
    id: string; plateNumber: string; stopName: string | null; note: string; seenAt: number; receivedAt: number;
    hidden: number; confirmations: number; userId: string | null; userName: string | null; userEmail: string | null;
  }>();

  const hasMore = rows.results.length > SIGHTINGS_PAGE;
  const page = rows.results.slice(0, SIGHTINGS_PAGE);
  return c.json({
    sightings: page.map(({ hidden, ...s }) => ({ ...s, hidden: hidden === 1 })),
    nextBefore: hasMore ? page[page.length - 1]!.seenAt : null,
  });
});

admin.patch('/sightings/:id', async (c) => {
  const { hidden } = await readBody(c, z.object({ hidden: z.boolean() }));
  const row = await c.env.DB.prepare('UPDATE sightings SET hidden = ? WHERE id = ? RETURNING id')
    .bind(hidden ? 1 : 0, c.req.param('id'))
    .first<{ id: string }>();
  if (!row) throw notFound();
  return c.json({ ok: true });
});

/** LIKE treats % and _ as wildcards, so escape them and the escape character itself. */
function likePattern(search: string): string {
  return `%${search.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
}

admin.get('/users', async (c) => {
  const pattern = likePattern((c.req.query('search') ?? '').trim());
  const rows = await c.env.DB.prepare(
    `SELECT u.id, u.name, u.email, u.suspended,
            (SELECT COUNT(*) FROM sightings s WHERE s.user_id = u.id AND s.hidden = 0) AS reportCount
     FROM users u
     WHERE u.name LIKE ?1 ESCAPE '\\' OR u.email LIKE ?1 ESCAPE '\\'
     ORDER BY u.name, u.id
     LIMIT ?2`,
  ).bind(pattern, USERS_PAGE).all<{ id: string; name: string; email: string; suspended: number; reportCount: number }>();

  return c.json({
    users: rows.results.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      isAdmin: isAdminEmail(c.env, u.email),
      suspended: u.suspended === 1,
      reportCount: u.reportCount,
    })),
  });
});

admin.patch('/users/:id', async (c) => {
  const id = c.req.param('id');
  const { suspended } = await readBody(c, z.object({ suspended: z.boolean() }));
  const user = await c.env.DB.prepare('SELECT email FROM users WHERE id = ?').bind(id).first<{ email: string }>();
  if (!user) throw notFound();
  if (suspended && isAdminEmail(c.env, user.email)) {
    throw new ApiError(409, 'CANNOT_SUSPEND_ADMIN', 'Admins cannot be suspended.');
  }

  const statements: D1PreparedStatement[] = [
    c.env.DB.prepare('UPDATE users SET suspended = ? WHERE id = ?').bind(suspended ? 1 : 0, id),
  ];
  // Suspending signs the user out at once; unsuspending leaves them to sign in again.
  if (suspended) statements.push(c.env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(id));
  await c.env.DB.batch(statements);
  return c.json({ ok: true });
});
