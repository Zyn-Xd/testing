-- Reports people put together themselves. `query` holds only choices from lists in the code, never SQL.
-- A client, model or branch it is about has its own column, so the report goes when that record does instead of quietly covering everyone.
CREATE TABLE own_reports (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  query TEXT NOT NULL,
  client_id TEXT REFERENCES clients(id) ON DELETE CASCADE,
  model_id TEXT REFERENCES models(id) ON DELETE CASCADE,
  branch_id TEXT REFERENCES branches(id) ON DELETE CASCADE,
  shared INTEGER NOT NULL DEFAULT 0 CHECK (shared IN (0, 1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX own_reports_org ON own_reports (org_id, user_id);
CREATE INDEX own_reports_user ON own_reports (user_id);
CREATE INDEX own_reports_client ON own_reports (client_id);
CREATE INDEX own_reports_model ON own_reports (model_id);
CREATE INDEX own_reports_branch ON own_reports (branch_id);
-- Someone's private reports go with them. Shared ones stay with the team.
CREATE TRIGGER own_reports_left AFTER DELETE ON members
BEGIN
  DELETE FROM own_reports WHERE org_id = OLD.org_id AND shared = 0 AND (user_id = OLD.user_id OR user_id IS NULL);
END;
