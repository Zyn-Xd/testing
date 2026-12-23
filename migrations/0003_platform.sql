-- Accounts and workspaces. Every table that belongs to a workspace has org_id, and every query filters on it.
CREATE TABLE users (id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, password TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE TABLE user_sessions (hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL);
CREATE INDEX user_sessions_user ON user_sessions (user_id);
CREATE TABLE orgs (id TEXT PRIMARY KEY, handle TEXT NOT NULL UNIQUE, name TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('solo', 'agency')), currency TEXT NOT NULL DEFAULT 'GBP', timezone TEXT NOT NULL DEFAULT 'Europe/London', created_at INTEGER NOT NULL);
CREATE TABLE members (org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'booker', 'viewer')), created_at INTEGER NOT NULL, PRIMARY KEY (org_id, user_id));
CREATE INDEX members_user ON members (user_id);
CREATE TABLE activity (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, user_id TEXT, action TEXT NOT NULL, subject TEXT NOT NULL, subject_id TEXT, created_at INTEGER NOT NULL);
CREATE INDEX activity_org ON activity (org_id, created_at);

-- The three records every module shares. Modules add their own tables beside these.
CREATE TABLE models (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, name TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'archived')), created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE INDEX models_org ON models (org_id, status, name);
CREATE TABLE clients (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, name TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')), created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE INDEX clients_org ON clients (org_id, status, name);
CREATE TABLE jobs (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, client_id TEXT REFERENCES clients(id) ON DELETE SET NULL, title TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'enquiry' CHECK (status IN ('enquiry', 'option', 'confirmed', 'done', 'cancelled')), starts_on TEXT, ends_on TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE INDEX jobs_org ON jobs (org_id, status, starts_on);
CREATE TABLE job_models (job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, fee INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (job_id, model_id));
CREATE INDEX job_models_model ON job_models (org_id, model_id);
