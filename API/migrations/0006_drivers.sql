-- Who drives each vehicle. AUTOINCREMENT never uses an id again, so an old link cannot show someone else.
-- photo_version goes up with every change of the photo, so its address changes too.
-- photo comes last, so SQLite can read the rest of the row without it.
CREATE TABLE drivers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  vehicle_id INTEGER NOT NULL UNIQUE REFERENCES vehicles (id),
  nickname TEXT NOT NULL,
  -- Worked out again from driver_ratings with every change there, without the hidden ones. See src/drivers.ts.
  rating_count INTEGER NOT NULL DEFAULT 0,
  rating_sum INTEGER NOT NULL DEFAULT 0,
  photo_version INTEGER NOT NULL DEFAULT 0,
  photo_type TEXT CHECK (photo_type IN ('image/webp', 'image/jpeg')),
  photo BLOB,
  CHECK ((photo IS NULL) = (photo_type IS NULL))
);

-- id is random, because everyone can see it. tags is a JSON array of ids from DRIVER_TAGS.
CREATE TABLE driver_ratings (
  id TEXT PRIMARY KEY,
  driver_id INTEGER NOT NULL REFERENCES drivers (id),
  user_id TEXT NOT NULL REFERENCES users (id),
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  tags TEXT NOT NULL DEFAULT '[]',
  comment TEXT NOT NULL DEFAULT '',
  hidden INTEGER NOT NULL DEFAULT 0 CHECK (hidden IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE (driver_id, user_id)
);
-- A driver's reviews, and everyone's for admins, last changed first.
CREATE INDEX driver_ratings_driver_updated ON driver_ratings (driver_id, hidden, updated_at DESC, id DESC);
CREATE INDEX driver_ratings_updated ON driver_ratings (updated_at DESC, id DESC);
