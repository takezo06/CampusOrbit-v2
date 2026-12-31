import { Hono } from 'hono';
import { DRIVER_COLUMNS, toDriver, type DriverRow } from '../drivers';
import { fareQueries, toFares, type FareResults } from '../fares';
import { notFound, readId, type AppEnv } from '../http';
import { RECENT_PER_STOP, RECENT_PER_VEHICLE, STOP_HISTORY_PAGE } from '../rules';

type Stop = { id: number; name: string; description: string; lat: number | null; lng: number | null };
type Vehicle = { id: number; plateNumber: string; bodyNumber: string; type: string };
type VehicleRow = Vehicle & (DriverRow | { driverId: null });
type Sighting = {
  id: string; vehicleId: number; stopId: number | null; lat: number | null; lng: number | null;
  note: string; seenAt: number; confirmations: number;
};
type StopSighting = {
  id: string; plateNumber: string; bodyNumber: string; note: string; seenAt: number; confirmations: number;
};

/** The columns of a StopSighting. Names the vehicle, because one that is switched off is not in the vehicle list. */
const STOP_SIGHTING = `s.id, v.plate_number AS plateNumber, v.body_number AS bodyNumber, s.note, s.seen_at AS seenAt,
              (SELECT COUNT(*) FROM confirmations c WHERE c.sighting_id = s.id) AS confirmations`;

export const transit = new Hono<AppEnv>();

/** Public, so nothing here may identify a student. */
transit.get('/transit', async (c) => {
  const [stops, vehicles, sightings, atStops, ...fares] = await c.env.DB.batch([
    c.env.DB.prepare('SELECT id, name, description, lat, lng FROM stops WHERE is_active = 1 ORDER BY sort_order, id'),
    c.env.DB.prepare(
      `SELECT v.id, v.plate_number AS plateNumber, v.body_number AS bodyNumber, v.type, ${DRIVER_COLUMNS}
       FROM vehicles v LEFT JOIN drivers ON drivers.vehicle_id = v.id
       WHERE v.is_active = 1 ORDER BY v.body_number, v.id`,
    ),
    // CROSS JOIN makes SQLite start from the few vehicles. With a plain JOIN it reads every sighting ever made.
    c.env.DB.prepare(
      `SELECT s.id, s.vehicle_id AS vehicleId, s.stop_id AS stopId, s.lat, s.lng, s.note, s.seen_at AS seenAt,
              (SELECT COUNT(*) FROM confirmations c WHERE c.sighting_id = s.id) AS confirmations
       FROM vehicles v CROSS JOIN sightings s ON s.id IN (
         SELECT id FROM sightings WHERE vehicle_id = v.id AND hidden = 0
         ORDER BY seen_at DESC LIMIT ?)
       WHERE v.is_active = 1
       ORDER BY s.seen_at DESC`,
    ).bind(RECENT_PER_VEHICLE),
    // One more than is shown, to know whether there are more. CROSS JOIN for the same reason as above.
    c.env.DB.prepare(
      `SELECT s.stop_id AS stopId, ${STOP_SIGHTING}
       FROM stops st CROSS JOIN sightings s ON s.id IN (
         SELECT id FROM sightings WHERE stop_id = st.id AND hidden = 0
         ORDER BY seen_at DESC, id DESC LIMIT ?)
       CROSS JOIN vehicles v ON v.id = s.vehicle_id
       WHERE st.is_active = 1
       ORDER BY s.seen_at DESC, s.id DESC`,
    ).bind(RECENT_PER_STOP + 1),
    ...fareQueries(c.env.DB),
  ]) as [D1Result<Stop>, D1Result<VehicleRow>, D1Result<Sighting>, D1Result<StopSighting & { stopId: number }>, ...FareResults];

  const byVehicle = Map.groupBy(sightings.results, (sighting) => sighting.vehicleId);
  const byStop = Map.groupBy(atStops.results, (sighting) => sighting.stopId);
  return c.json({
    serverTime: Date.now(),
    stops: stops.results.map((stop) => {
      const recent = (byStop.get(stop.id) ?? []).map(({ stopId: _, ...sighting }) => sighting);
      return { ...stop, sightings: recent.slice(0, RECENT_PER_STOP), hasMore: recent.length > RECENT_PER_STOP };
    }),
    fares: toFares(...fares),
    vehicles: vehicles.results.map((vehicle) => ({
      id: vehicle.id,
      plateNumber: vehicle.plateNumber,
      bodyNumber: vehicle.bodyNumber,
      type: vehicle.type,
      driver: vehicle.driverId === null ? null : toDriver(vehicle),
      sightings: (byVehicle.get(vehicle.id) ?? []).map(({ vehicleId: _, ...sighting }) => sighting),
    })),
  });
});

/**
 * Everything ever seen at one stop, newest first. before: the id of the last sighting already
 * listed. An id, not a time, so two sightings in the same millisecond are never skipped or repeated.
 */
transit.get('/stops/:id/sightings', async (c) => {
  const stopId = readId(c);
  const before = c.req.query('before');
  const db = c.env.DB;

  const [stop, edge] = await Promise.all([
    db.prepare('SELECT 1 FROM stops WHERE id = ? AND is_active = 1').bind(stopId).first(),
    before === undefined
      ? null
      : db.prepare('SELECT seen_at AS seenAt, id FROM sightings WHERE id = ? AND stop_id = ?').bind(before, stopId)
        .first<{ seenAt: number; id: string }>(),
  ]);
  if (!stop || (before !== undefined && !edge)) throw notFound();

  const older = edge ? 'AND (s.seen_at, s.id) < (?, ?)' : '';
  const rows = await db.prepare(
    `SELECT ${STOP_SIGHTING}
     FROM sightings s JOIN vehicles v ON v.id = s.vehicle_id
     WHERE s.stop_id = ? AND s.hidden = 0 ${older}
     ORDER BY s.seen_at DESC, s.id DESC
     LIMIT ?`,
  ).bind(stopId, ...(edge ? [edge.seenAt, edge.id] : []), STOP_HISTORY_PAGE + 1).all<StopSighting>();

  const sightings = rows.results.slice(0, STOP_HISTORY_PAGE);
  const hasMore = rows.results.length > STOP_HISTORY_PAGE;
  return c.json({ sightings, nextBefore: hasMore ? sightings[sightings.length - 1]!.id : null });
});
