CREATE TABLE users (
  id TEXT PRIMARY KEY,
  google_sub TEXT UNIQUE,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  suspended INTEGER NOT NULL DEFAULT 0 CHECK (suspended IN (0, 1)),
  created_at INTEGER NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id),
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX sessions_expiry ON sessions (expires_at);

CREATE TABLE stops (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  lat REAL,
  lng REAL,
  sort_order INTEGER NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  CHECK ((lat IS NULL) = (lng IS NULL))
);

CREATE TABLE vehicles (
  id INTEGER PRIMARY KEY,
  plate_number TEXT NOT NULL UNIQUE,
  body_number TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('ikot', 'toda')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

-- id is generated on the phone, so resending a saved report cannot create a copy.
-- source, lat and lng exist for the planned ESP32 trackers, which have no user
-- and may report a position between stops.
CREATE TABLE sightings (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL CHECK (source IN ('student', 'device')),
  user_id TEXT REFERENCES users (id),
  vehicle_id INTEGER NOT NULL REFERENCES vehicles (id),
  stop_id INTEGER REFERENCES stops (id),
  lat REAL,
  lng REAL,
  note TEXT NOT NULL DEFAULT '',
  seen_at INTEGER NOT NULL,
  received_at INTEGER NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1)),
  CHECK (source <> 'student' OR (user_id IS NOT NULL AND stop_id IS NOT NULL)),
  CHECK (stop_id IS NOT NULL OR (lat IS NOT NULL AND lng IS NOT NULL))
);
CREATE INDEX sightings_vehicle_seen ON sightings (vehicle_id, hidden, seen_at DESC);
CREATE INDEX sightings_user_seen ON sightings (user_id, seen_at);
CREATE INDEX sightings_seen ON sightings (seen_at);

CREATE TABLE confirmations (
  sighting_id TEXT NOT NULL REFERENCES sightings (id),
  user_id TEXT NOT NULL REFERENCES users (id),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (sighting_id, user_id)
) WITHOUT ROWID;

-- Rebuilt every night by the scheduled job.
CREATE TABLE usual_times (
  stop_id INTEGER NOT NULL REFERENCES stops (id),
  hour INTEGER NOT NULL CHECK (hour BETWEEN 0 AND 23),
  days_seen INTEGER NOT NULL,
  PRIMARY KEY (stop_id, hour)
) WITHOUT ROWID;
