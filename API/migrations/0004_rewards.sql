-- What each confirmation paid the student who made it, and the bonus it brought the student who
-- reported the sighting. Kept here so the bonus counts from the time of the confirmation.
ALTER TABLE confirmations ADD COLUMN points INTEGER NOT NULL DEFAULT 0;
ALTER TABLE confirmations ADD COLUMN author_points INTEGER NOT NULL DEFAULT 0;

-- For a student's daily limits, and the list of what they confirmed.
CREATE INDEX confirmations_user_created ON confirmations (user_id, created_at);
