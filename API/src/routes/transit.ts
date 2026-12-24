import { Hono } from 'hono';
import type { AppEnv } from '../http';
import { RECENT_PER_VEHICLE } from '../rules';

type Stop = { id: number; name: string; description: string; lat: number | null; lng: number | null };
type Vehicle = { id: number; plateNumber: string; bodyNumber: string; type: string };
type Sighting = {
  id: string; vehicleId: number; stopId: number | null; lat: number | null; lng: number | null;
  note: string; seenAt: number; confirmations: number;
};

export const transit = new Hono<AppEnv>();

/** Public, so nothing here may identify a student. */
transit.get('/transit', async (c) => {
  const [stops, vehicles, sightings] = await c.env.DB.batch([
    c.env.DB.prepare('SELECT id, name, description, lat, lng FROM stops WHERE is_active = 1 ORDER BY sort_order, id'),
    c.env.DB.prepare(
      `SELECT id, plate_number AS plateNumber, body_number AS bodyNumber, type
       FROM vehicles WHERE is_active = 1 ORDER BY body_number, id`,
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
  ]) as [D1Result<Stop>, D1Result<Vehicle>, D1Result<Sighting>];

  const byVehicle = Map.groupBy(sightings.results, (sighting) => sighting.vehicleId);
  return c.json({
    serverTime: Date.now(),
    stops: stops.results,
    vehicles: vehicles.results.map((vehicle) => ({
      ...vehicle,
      sightings: (byVehicle.get(vehicle.id) ?? []).map(({ vehicleId: _, ...sighting }) => sighting),
    })),
  });
});

transit.get('/usual-times', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT u.stop_id AS stopId, u.hour, u.days_seen AS daysSeen
     FROM usual_times u JOIN stops s ON s.id = u.stop_id
     WHERE s.is_active = 1
     ORDER BY u.stop_id, u.hour`,
  ).all<{ stopId: number; hour: number; daysSeen: number }>();
  return c.json({ usualTimes: rows.results });
});
