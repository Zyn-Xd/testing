-- Private files kept with a model, a client or a booking. A file belongs to exactly one of them.
CREATE TABLE files (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  model_id TEXT REFERENCES models(id) ON DELETE CASCADE, client_id TEXT REFERENCES clients(id) ON DELETE CASCADE, job_id TEXT REFERENCES jobs(id) ON DELETE CASCADE,
  name TEXT NOT NULL, kind TEXT NOT NULL, type TEXT NOT NULL, size INTEGER NOT NULL, expires_on TEXT,
  money INTEGER NOT NULL DEFAULT 0 CHECK (money IN (0, 1)), user_id TEXT REFERENCES users(id) ON DELETE SET NULL, created_at INTEGER NOT NULL,
  CHECK ((model_id IS NOT NULL) + (client_id IS NOT NULL) + (job_id IS NOT NULL) = 1));
CREATE INDEX files_model ON files (org_id, model_id);
CREATE INDEX files_client ON files (org_id, client_id);
CREATE INDEX files_job ON files (org_id, job_id);
CREATE INDEX files_expiry ON files (org_id, expires_on) WHERE expires_on IS NOT NULL;
-- The database keeps at most 2 MB in one row, so a file is stored in pieces.
CREATE TABLE file_parts (file_id TEXT NOT NULL REFERENCES files(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, part INTEGER NOT NULL, body TEXT NOT NULL, PRIMARY KEY (file_id, part));
