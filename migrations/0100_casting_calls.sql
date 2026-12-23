-- A role put on the agency's website for anyone to apply for. It has its own words, because a brief can be private to the client.
CREATE TABLE casting_calls (
  role_id TEXT PRIMARY KEY REFERENCES casting_roles(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, casting_id TEXT NOT NULL REFERENCES castings(id) ON DELETE CASCADE,
  title_en TEXT NOT NULL, title_fr TEXT NOT NULL DEFAULT '', words_en TEXT NOT NULL, words_fr TEXT NOT NULL DEFAULT '', closes_on TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX casting_calls_org ON casting_calls (org_id, closes_on);
CREATE INDEX casting_calls_casting ON casting_calls (casting_id);
-- The title is kept too, so an application still says what it was for once the call has gone.
ALTER TABLE applications ADD COLUMN role_id TEXT REFERENCES casting_roles(id) ON DELETE SET NULL;
ALTER TABLE applications ADD COLUMN call_title TEXT NOT NULL DEFAULT '';
CREATE INDEX applications_role ON applications (role_id);
