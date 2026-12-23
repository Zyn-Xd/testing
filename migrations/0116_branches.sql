-- Offices of one agency. A model or a booking can belong to one of them, or to none.
CREATE TABLE branches (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, name TEXT NOT NULL COLLATE NOCASE, address TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, UNIQUE (org_id, name));
ALTER TABLE models ADD COLUMN branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL;
ALTER TABLE jobs ADD COLUMN branch_id TEXT REFERENCES branches(id) ON DELETE SET NULL;
CREATE INDEX models_branch ON models (branch_id) WHERE branch_id IS NOT NULL;
CREATE INDEX jobs_branch ON jobs (branch_id) WHERE branch_id IS NOT NULL;
