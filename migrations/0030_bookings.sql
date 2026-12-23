-- Bookings: everything about a job that the shared jobs table doesn't hold. A job made elsewhere may have no booking_details row yet.
CREATE TABLE booking_details (job_id TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, location TEXT NOT NULL DEFAULT '', call_time TEXT NOT NULL DEFAULT '', usage_media TEXT NOT NULL DEFAULT '', usage_territory TEXT NOT NULL DEFAULT '', usage_length TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', sheet_notes TEXT NOT NULL DEFAULT '', option_until TEXT);
CREATE INDEX booking_details_org ON booking_details (org_id);

CREATE TABLE booking_schedule (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, day TEXT NOT NULL, time TEXT NOT NULL DEFAULT '', what TEXT NOT NULL, place TEXT NOT NULL DEFAULT '');
CREATE INDEX booking_schedule_job ON booking_schedule (job_id, day, time);

-- show_details: put this person's phone and email on the call sheet.
CREATE TABLE booking_contacts (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, position INTEGER NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', show_details INTEGER NOT NULL DEFAULT 0);
CREATE INDEX booking_contacts_job ON booking_contacts (job_id, position);

CREATE TABLE booking_items (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK (kind IN ('wardrobe', 'packing')), label TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL);
CREATE INDEX booking_items_job ON booking_items (job_id, kind, created_at);

-- One row for each model and day a booking holds. First, second and so on is counted from the live rows with a lower place,
-- so everyone behind moves up by themselves when a row is released, deleted or runs out.
CREATE TABLE booking_options (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE, day TEXT NOT NULL, place INTEGER NOT NULL, expires_on TEXT, released INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, UNIQUE (job_id, model_id, day));
CREATE UNIQUE INDEX booking_options_place ON booking_options (org_id, model_id, day, place);

-- action is NOT NULL on purpose: saving a change that breaks a rule sets it to NULL, which undoes the whole batch.
CREATE TABLE booking_history (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, user_id TEXT, action TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL);
CREATE INDEX booking_history_job ON booking_history (job_id, created_at);

-- Private links to a call sheet. Only the hash is kept. The link works to the end of expires_on.
CREATE TABLE booking_shares (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, hash TEXT NOT NULL UNIQUE, expires_on TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX booking_shares_job ON booking_shares (job_id);
