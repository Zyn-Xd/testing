-- Journeys and places to stay for a booking. With no model, a line is for everyone on it.
CREATE TABLE booking_travel (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, model_id TEXT REFERENCES models(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('flight', 'train', 'car', 'stay', 'other')), what TEXT NOT NULL, starts_on TEXT NOT NULL, starts_at TEXT NOT NULL DEFAULT '', ends_on TEXT, ends_at TEXT NOT NULL DEFAULT '',
  place_from TEXT NOT NULL DEFAULT '', place_to TEXT NOT NULL DEFAULT '', reference TEXT NOT NULL DEFAULT '');
CREATE INDEX booking_travel_job ON booking_travel (job_id, starts_on);
CREATE INDEX booking_travel_org ON booking_travel (org_id);
CREATE INDEX booking_travel_model ON booking_travel (model_id);
