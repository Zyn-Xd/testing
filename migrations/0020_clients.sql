-- What the clients module keeps beside the shared clients table. A client made by another module may have no row in client_details.
CREATE TABLE client_details (client_id TEXT PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, type TEXT NOT NULL DEFAULT 'other' CHECK (type IN ('brand', 'magazine', 'photographer', 'production', 'casting', 'other')), website TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '');
CREATE INDEX client_details_org ON client_details (org_id, type);

-- Apart from the rest, because only people with the money permission may see it.
CREATE TABLE client_billing (client_id TEXT PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, address TEXT NOT NULL DEFAULT '', tax_number TEXT NOT NULL DEFAULT '', terms_days INTEGER CHECK (terms_days BETWEEN 0 AND 365));
CREATE INDEX client_billing_org ON client_billing (org_id);

CREATE TABLE client_tags (client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, tag TEXT NOT NULL COLLATE NOCASE, PRIMARY KEY (client_id, tag));
CREATE INDEX client_tags_org ON client_tags (org_id, tag);

CREATE TABLE client_contacts (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE, name TEXT NOT NULL, role TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', main INTEGER NOT NULL DEFAULT 0 CHECK (main IN (0, 1)), created_at INTEGER NOT NULL);
CREATE INDEX client_contacts_client ON client_contacts (org_id, client_id);
CREATE UNIQUE INDEX client_contacts_main ON client_contacts (client_id) WHERE main = 1;

CREATE TABLE client_log (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK (kind IN ('call', 'email', 'meeting')), day TEXT NOT NULL, summary TEXT NOT NULL, user_id TEXT REFERENCES users(id) ON DELETE SET NULL, created_at INTEGER NOT NULL);
CREATE INDEX client_log_client ON client_log (org_id, client_id, day);

CREATE TABLE client_tasks (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE, title TEXT NOT NULL, due_on TEXT NOT NULL, assignee_id TEXT REFERENCES users(id) ON DELETE SET NULL, done_at INTEGER, created_at INTEGER NOT NULL);
CREATE INDEX client_tasks_client ON client_tasks (org_id, client_id);
CREATE INDEX client_tasks_due ON client_tasks (org_id, due_on) WHERE done_at IS NULL;

-- A merged client stays in clients, archived, so records in other modules that still point at it aren't lost. into_id is where it went.
CREATE TABLE client_merges (from_id TEXT PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE, into_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, user_id TEXT REFERENCES users(id) ON DELETE SET NULL, created_at INTEGER NOT NULL, CHECK (from_id <> into_id));
CREATE INDEX client_merges_into ON client_merges (org_id, into_id);
