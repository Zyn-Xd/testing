-- Private pages for models, and calendars that a phone or computer can follow.
CREATE TABLE model_links (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE, hash TEXT NOT NULL UNIQUE, expires_on TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX model_links_model ON model_links (org_id, model_id);
-- Set when the model added the dates on their own page. Only those can be taken off there.
ALTER TABLE model_dates ADD COLUMN by_model INTEGER NOT NULL DEFAULT 0 CHECK (by_model IN (0, 1));
CREATE TABLE calendar_links (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, hash TEXT NOT NULL UNIQUE, expires_on TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX calendar_links_person ON calendar_links (org_id, user_id);
