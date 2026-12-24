import { Hono } from 'hono';
import { z } from 'zod';
import { ApiError, notFound, readBody, readId, type AppEnv } from '../../http';

type Value = string | number | boolean | null;
type Values = Record<string, Value>;

type Catalog = {
  /** The table, and the name of the list in the response. */
  table: 'vehicles' | 'stops';
  /** Everything an admin can edit, besides isActive. Each field's column has the same name in snake_case. */
  fields: Record<string, z.ZodType<Value>>;
  /** Fields that may be left out when adding an entry. */
  defaults?: Values;
  /** A rule across several fields. It sees only the fields that were sent when editing. */
  rule?: { check: (values: Partial<Values>) => boolean; message: string; path: string[] };
  orderBy: string;
  duplicateMessage: string;
};

const columnOf = (field: string) => field.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
const toColumn = (value: Value | undefined) => (typeof value === 'boolean' ? Number(value) : value);
const toJson = (row: Values) => ({ ...row, isActive: row.isActive === 1 });

/**
 * List, add and edit routes for a list that admins manage. Entries are switched off with
 * isActive, never deleted, so past sightings stay intact.
 */
export function catalogRoutes({ table, fields, defaults = {}, rule, orderBy, duplicateMessage }: Catalog) {
  const shape = { ...fields, isActive: z.boolean() };
  const { check, ...problem } = rule ?? { check: () => true, message: '' };
  const allDefaults: Values = { ...defaults, isActive: true };

  const added = z
    .object(Object.fromEntries(Object.entries(shape).map(([name, field]) => [name, name in allDefaults ? field.optional() : field])))
    .transform((sent) => ({ ...allDefaults, ...sent }) as Values)
    .refine(check, problem);
  const edited = z
    .object(shape)
    .partial()
    .transform((sent) => sent as Values)
    .refine((sent) => Object.keys(sent).length > 0, 'send at least one field to change')
    .refine(check, problem);

  // Column names come only from the definition above, never from the request.
  const names = Object.keys(shape);
  const selected = ['id', ...names.map((name) => `${columnOf(name)} AS ${name}`)].join(', ');

  /** Runs an insert or update and returns the entry, turning a UNIQUE violation into a clear 409. */
  async function write(statement: D1PreparedStatement) {
    try {
      const row = await statement.first<Values>();
      return row && toJson(row);
    } catch (err) {
      if (err instanceof Error && err.message.includes('UNIQUE constraint failed')) {
        throw new ApiError(409, 'ALREADY_EXISTS', duplicateMessage);
      }
      throw err;
    }
  }

  const routes = new Hono<AppEnv>();

  routes.get('/', async (c) => {
    const rows = await c.env.DB.prepare(`SELECT ${selected} FROM ${table} ORDER BY ${orderBy}`).all<Values>();
    return c.json({ [table]: rows.results.map(toJson) });
  });

  routes.post('/', async (c) => {
    const body = await readBody(c, added);
    const entry = await write(c.env.DB.prepare(
      `INSERT INTO ${table} (${names.map(columnOf).join(', ')}) VALUES (${names.map(() => '?').join(', ')}) RETURNING ${selected}`,
    ).bind(...names.map((name) => toColumn(body[name]))));
    return c.json(entry, 201);
  });

  routes.patch('/:id', async (c) => {
    const id = readId(c);
    const body = await readBody(c, edited);
    const changed = names.filter((name) => body[name] !== undefined);
    const entry = await write(c.env.DB.prepare(
      `UPDATE ${table} SET ${changed.map((name) => `${columnOf(name)} = ?`).join(', ')} WHERE id = ? RETURNING ${selected}`,
    ).bind(...changed.map((name) => toColumn(body[name])), id));
    if (!entry) throw notFound();
    return c.json(entry);
  });

  return routes;
}
