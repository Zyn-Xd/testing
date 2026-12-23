-- What the team says to each other about a model, a client or a booking.
CREATE TABLE comments (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  model_id TEXT REFERENCES models(id) ON DELETE CASCADE, client_id TEXT REFERENCES clients(id) ON DELETE CASCADE, job_id TEXT REFERENCES jobs(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL,
  CHECK ((model_id IS NOT NULL) + (client_id IS NOT NULL) + (job_id IS NOT NULL) = 1));
CREATE INDEX comments_model ON comments (org_id, model_id, created_at);
CREATE INDEX comments_client ON comments (org_id, client_id, created_at);
CREATE INDEX comments_job ON comments (org_id, job_id, created_at);
