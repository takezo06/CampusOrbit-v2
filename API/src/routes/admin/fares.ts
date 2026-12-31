import { Hono } from 'hono';
import { z } from 'zod';
import { FARE_MAX, FARE_MIN } from '../../../../SHARED/rules';
import { fareQueries, toFares, type FareResults } from '../../fares';
import { ApiError, readBody, type AppEnv } from '../../http';

const pesos = z.number().int().min(FARE_MIN).max(FARE_MAX);
const stopId = z.number().int().positive();

const regular = z.object({ pesos });
/** The stops in either order. pesos: null goes back to the regular fare. */
const special = z.object({
  stopIds: z.tuple([stopId, stopId]).refine(([a, b]) => a !== b, 'must be two different stops'),
  pesos: pesos.nullable(),
});

export const fares = new Hono<AppEnv>();

fares.get('/', async (c) => {
  const results = await c.env.DB.batch([...fareQueries(c.env.DB)]);
  return c.json(toFares(...(results as FareResults)));
});

fares.patch('/regular', async (c) => {
  const body = await readBody(c, regular);
  await c.env.DB.prepare('UPDATE regular_fare SET pesos = ?').bind(body.pesos).run();
  return c.json({ ok: true });
});

fares.patch('/special', async (c) => {
  const { stopIds, pesos } = await readBody(c, special);
  const pair = [Math.min(...stopIds), Math.max(...stopIds)];
  const db = c.env.DB;

  if (pesos === null) {
    await db.prepare('DELETE FROM special_fares WHERE stop_a = ? AND stop_b = ?').bind(...pair).run();
    return c.json({ ok: true });
  }
  try {
    await db.prepare(
      `INSERT INTO special_fares (stop_a, stop_b, pesos) VALUES (?, ?, ?)
       ON CONFLICT (stop_a, stop_b) DO UPDATE SET pesos = excluded.pesos`,
    ).bind(...pair, pesos).run();
  } catch (err) {
    if (err instanceof Error && err.message.includes('FOREIGN KEY constraint failed')) {
      throw new ApiError(422, 'UNKNOWN_STOP', 'That stop does not exist.');
    }
    throw err;
  }
  return c.json({ ok: true });
});
