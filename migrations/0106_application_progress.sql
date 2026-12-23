-- How far a new application has got: looked at, worth meeting, or a meeting agreed. The note is for the team only.
ALTER TABLE applications ADD COLUMN stage TEXT NOT NULL DEFAULT '' CHECK (stage IN ('', 'shortlist', 'meeting'));
ALTER TABLE applications ADD COLUMN meet_on TEXT;
ALTER TABLE applications ADD COLUMN meet_at TEXT NOT NULL DEFAULT '';
ALTER TABLE applications ADD COLUMN meet_place TEXT NOT NULL DEFAULT '';
ALTER TABLE applications ADD COLUMN staff_note TEXT NOT NULL DEFAULT '';
CREATE INDEX applications_meetings ON applications (org_id, meet_on) WHERE stage = 'meeting';
