-- Contracts: templates with versions, documents made from them, the people who sign, and what happened.
CREATE TABLE contract_templates (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, name TEXT NOT NULL,
  starter INTEGER NOT NULL DEFAULT 0, fees INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE INDEX contract_templates_org ON contract_templates (org_id, archived, name);
CREATE TABLE contract_template_versions (
  template_id TEXT NOT NULL REFERENCES contract_templates(id) ON DELETE CASCADE, version INTEGER NOT NULL,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, body TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
  made_by TEXT NOT NULL, created_at INTEGER NOT NULL, PRIMARY KEY (template_id, version));
CREATE INDEX contract_template_versions_org ON contract_template_versions (org_id);

-- body and vals are the draft. frozen is the exact text that was sent, and fingerprint is its SHA-256.
-- revision changes on every save, so a change can check that nobody else got there first.
CREATE TABLE contract_documents (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'completed', 'declined', 'cancelled')),
  template_id TEXT REFERENCES contract_templates(id) ON DELETE SET NULL, template_version INTEGER,
  copied_from TEXT REFERENCES contract_documents(id) ON DELETE SET NULL,
  client_id TEXT REFERENCES clients(id) ON DELETE SET NULL, model_id TEXT REFERENCES models(id) ON DELETE SET NULL, job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  body TEXT NOT NULL, vals TEXT NOT NULL DEFAULT '{}', fees INTEGER NOT NULL DEFAULT 0, in_order INTEGER NOT NULL DEFAULT 0,
  sign_by TEXT, ends_on TEXT, frozen TEXT, fingerprint TEXT, revision TEXT NOT NULL,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, sent_at INTEGER, completed_at INTEGER,
  CHECK (status = 'draft' OR (frozen IS NOT NULL AND fingerprint IS NOT NULL AND sign_by IS NOT NULL)));
CREATE INDEX contract_documents_org ON contract_documents (org_id, updated_at);
CREATE INDEX contract_documents_ends ON contract_documents (org_id, status, ends_on);
CREATE INDEX contract_documents_client ON contract_documents (client_id);
CREATE INDEX contract_documents_model ON contract_documents (model_id);
CREATE INDEX contract_documents_job ON contract_documents (job_id);
CREATE INDEX contract_documents_template ON contract_documents (template_id);
CREATE INDEX contract_documents_copied ON contract_documents (copied_from);

CREATE TABLE contract_signers (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, document_id TEXT NOT NULL REFERENCES contract_documents(id) ON DELETE CASCADE,
  position INTEGER NOT NULL, name TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', part TEXT NOT NULL DEFAULT '',
  token_hash TEXT UNIQUE, link_until TEXT, opened_at INTEGER,
  status TEXT NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'signed', 'declined')),
  signed_name TEXT, reason TEXT, fingerprint TEXT, answered_at INTEGER, answer_id TEXT, UNIQUE (document_id, position));
CREATE INDEX contract_signers_org ON contract_signers (org_id);

CREATE TABLE contract_events (
  id INTEGER PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, document_id TEXT NOT NULL REFERENCES contract_documents(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, who TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL);
CREATE INDEX contract_events_document ON contract_events (document_id, id);
CREATE INDEX contract_events_org ON contract_events (org_id);

-- The last line of defence: whatever the code does, sent text and given answers don't change.
CREATE TRIGGER contract_documents_frozen BEFORE UPDATE OF title, body, vals, frozen, fingerprint, in_order, ends_on, sent_at ON contract_documents WHEN old.status <> 'draft' BEGIN SELECT RAISE(ABORT, 'A sent contract cannot be changed'); END;
CREATE TRIGGER contract_signers_once BEFORE UPDATE OF status, signed_name, reason, fingerprint, answered_at, answer_id, name, part, position ON contract_signers WHEN old.status <> 'waiting' BEGIN SELECT RAISE(ABORT, 'Already answered'); END;
CREATE TRIGGER contract_events_kept BEFORE UPDATE ON contract_events BEGIN SELECT RAISE(ABORT, 'The record cannot be changed'); END;
