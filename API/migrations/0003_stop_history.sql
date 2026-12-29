-- The Stops page lists each stop's sightings, newest first.
CREATE INDEX sightings_stop_seen ON sightings (stop_id, hidden, seen_at DESC, id DESC);

-- The Times page is gone. This held nothing that cannot be worked out again from sightings.
DROP TABLE usual_times;
