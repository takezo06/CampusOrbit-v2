-- When a student deleted their account, or null. The row stays, without anything that says who they were,
-- because their sightings and confirmations still point at it.
ALTER TABLE users ADD COLUMN deleted_at INTEGER;
