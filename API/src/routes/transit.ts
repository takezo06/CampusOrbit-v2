import { Hono } from 'hono';
import type { AppEnv } from '../http';
import { RECENT_PER_VEHICLE } from '../rules';

type SightingRow = {
  vehicle_id: number;
  plate_number: string;
  body_number: string;
  type: 'ikot' | 'toda';
  id: string | null;
  stop_id: number | null;
  lat: number | null;
  lng: number | null;
  note: string | null;
  seen_at: number | null;
  confirmations: number;
};

export const transit = new Hono<AppEnv>();

transit.get('/transit', async (c) => {
  const [stops, rows] = await c.env.DB.batch([
    c.env.DB.prepare(
      'SELECT id, name, description, lat, lng FROM stops WHERE is_active = 1 ORDER BY sort_order, id',
    ),
    c.env.DB.prepare(`
      SELECT v.id AS vehicle_id, v.plate_number, v.body_number, v.type,
             s.id, s.stop_id, s.lat, s.lng, s.note, s.seen_at,
             (SELECT COUNT(*) FROM confirmations c WHERE c.sighting_id = s.id) AS confirmations
      FROM vehicles v
      LEFT JOIN sightings s ON s.id IN (
        SELECT id FROM sightings WHERE vehicle_id = v.id AND hidden = 0
        ORDER BY seen_at DESC LIMIT 5)
      WHERE v.is_active = 1
      ORDER BY v.body_number, v.id, s.seen_at DESC
    `),
  ]);

  const vehicles = new Map<number, {
    id: number; plateNumber: string; bodyNumber: string; type: string;
    sightings: { id: string; stopId: number | null; lat: number | null; lng: number | null; note: string; seenAt: number; confirmations: number }[];
  }>();
  for (const row of (rows?.results ?? []) as SightingRow[]) {
    let vehicle = vehicles.get(row.vehicle_id);
    if (!vehicle) {
      vehicle = { id: row.vehicle_id, plateNumber: row.plate_number, bodyNumber: row.body_number, type: row.type, sightings: [] };
      vehicles.set(row.vehicle_id, vehicle);
    }
    // The SQL already keeps only the newest RECENT_PER_VEHICLE; this keeps the rule in code too.
    if (row.id !== null && row.seen_at !== null && vehicle.sightings.length < RECENT_PER_VEHICLE) {
      vehicle.sightings.push({
        id: row.id, stopId: row.stop_id, lat: row.lat, lng: row.lng,
        note: row.note ?? '', seenAt: row.seen_at, confirmations: row.confirmations,
      });
    }
  }

  return c.json({
    serverTime: Date.now(),
    stops: ((stops?.results ?? []) as { id: number; name: string; description: string; lat: number | null; lng: number | null }[]).map((s) => ({
      id: s.id, name: s.name, description: s.description, lat: s.lat, lng: s.lng,
    })),
    vehicles: [...vehicles.values()],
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
