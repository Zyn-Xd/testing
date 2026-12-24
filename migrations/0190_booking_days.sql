-- Days of a booking that start at another time, or somewhere else, than the booking itself says. An empty column means as on the booking.
CREATE TABLE booking_days (
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  day TEXT NOT NULL,
  call_time TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (job_id, day),
  CHECK (call_time <> '' OR location <> '')
);
CREATE INDEX booking_days_org ON booking_days (org_id);

-- Dates change in several places, so a day that's no longer part of the booking goes from here.
CREATE TRIGGER booking_days_moved AFTER UPDATE OF starts_on, ends_on ON jobs
BEGIN
  DELETE FROM booking_days WHERE job_id = NEW.id AND (NEW.starts_on IS NULL OR day < NEW.starts_on OR day > coalesce(NEW.ends_on, NEW.starts_on));
END;
