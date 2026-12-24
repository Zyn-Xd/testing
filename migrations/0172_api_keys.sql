-- Keys for the agency's own tools to read its records. Only the hash is kept. A key belongs to the person who made it.
CREATE TABLE api_keys (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  hash TEXT NOT NULL UNIQUE,
  -- A JSON list, such as ["bookings","money"].
  scopes TEXT NOT NULL,
  expires_on TEXT NOT NULL,
  used_at INTEGER,
  -- How many times it was used since window_at, so one tool can't slow the site for everyone.
  window_at INTEGER NOT NULL DEFAULT 0,
  window_uses INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);
CREATE INDEX api_keys_org ON api_keys (org_id);
CREATE INDEX api_keys_user ON api_keys (user_id);

-- A key goes when its maker leaves or stops being a manager, and doesn't come back if they do.
CREATE TRIGGER api_keys_left AFTER DELETE ON members
BEGIN
  DELETE FROM api_keys WHERE org_id = OLD.org_id AND user_id = OLD.user_id;
END;
CREATE TRIGGER api_keys_lowered AFTER UPDATE OF role ON members WHEN NEW.role NOT IN ('owner', 'manager')
BEGIN
  DELETE FROM api_keys WHERE org_id = NEW.org_id AND user_id = NEW.user_id;
END;

-- Lists are read oldest change first, from where the last page ended.
CREATE INDEX models_changed ON models (org_id, updated_at, id);
CREATE INDEX clients_changed ON clients (org_id, updated_at, id);
CREATE INDEX jobs_changed ON jobs (org_id, updated_at, id);
CREATE INDEX money_documents_changed ON money_documents (org_id, updated_at, id);

-- Changes kept in another table count as changes to the record they belong to, or a tool asking for what's new would miss them.
CREATE TRIGGER changed_paid AFTER INSERT ON money_payments
BEGIN
  UPDATE money_documents SET updated_at = max(updated_at + 1, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)) WHERE id = NEW.invoice_id;
END;
CREATE TRIGGER changed_unpaid AFTER DELETE ON money_payments
BEGIN
  UPDATE money_documents SET updated_at = max(updated_at + 1, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)) WHERE id = OLD.invoice_id;
END;
CREATE TRIGGER changed_credited AFTER UPDATE OF state ON money_documents WHEN NEW.credits_id IS NOT NULL
BEGIN
  UPDATE money_documents SET updated_at = max(updated_at + 1, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)) WHERE id = NEW.credits_id;
END;
CREATE TRIGGER changed_billed AFTER UPDATE OF client_id ON money_documents WHEN NEW.client_id IS NOT OLD.client_id
BEGIN
  UPDATE money_documents SET updated_at = max(updated_at + 1, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)) WHERE id = NEW.id;
END;
CREATE TRIGGER changed_merged AFTER INSERT ON client_merges
BEGIN
  UPDATE money_documents SET updated_at = max(updated_at + 1, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)) WHERE client_id = NEW.from_id;
END;
CREATE TRIGGER changed_job AFTER UPDATE OF client_id, branch_id ON jobs WHEN NEW.client_id IS NOT OLD.client_id OR NEW.branch_id IS NOT OLD.branch_id
BEGIN
  UPDATE jobs SET updated_at = max(updated_at + 1, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)) WHERE id = NEW.id;
END;
CREATE TRIGGER changed_job_model AFTER DELETE ON job_models
BEGIN
  UPDATE jobs SET updated_at = max(updated_at + 1, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)) WHERE id = OLD.job_id;
END;
CREATE TRIGGER changed_model AFTER UPDATE OF branch_id ON models WHEN NEW.branch_id IS NOT OLD.branch_id
BEGIN
  UPDATE models SET updated_at = max(updated_at + 1, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)) WHERE id = NEW.id;
END;
CREATE TRIGGER changed_model_label AFTER INSERT ON model_labels
BEGIN
  UPDATE models SET updated_at = max(updated_at, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)) WHERE id = NEW.model_id;
END;
CREATE TRIGGER changed_model_unlabelled AFTER DELETE ON model_labels
BEGIN
  UPDATE models SET updated_at = max(updated_at, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)) WHERE id = OLD.model_id;
END;
CREATE TRIGGER changed_model_size AFTER INSERT ON model_measurements
BEGIN
  UPDATE models SET updated_at = max(updated_at, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)) WHERE id = NEW.model_id;
END;
CREATE TRIGGER changed_model_resized AFTER UPDATE ON model_measurements
BEGIN
  UPDATE models SET updated_at = max(updated_at, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)) WHERE id = NEW.model_id;
END;
CREATE TRIGGER changed_model_unsized AFTER DELETE ON model_measurements
BEGIN
  UPDATE models SET updated_at = max(updated_at, CAST((julianday('now') - 2440587.5) * 86400000 AS INTEGER)) WHERE id = OLD.model_id;
END;
