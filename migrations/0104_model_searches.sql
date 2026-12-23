-- Searches of the roster the team wants to come back to. Everyone in the workspace sees them.
CREATE TABLE model_searches (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, name TEXT NOT NULL, query TEXT NOT NULL, created_at INTEGER NOT NULL, UNIQUE (org_id, name));
