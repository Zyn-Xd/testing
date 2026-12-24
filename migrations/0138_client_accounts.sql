-- Accounts for people at a client: who can sign in for which client, and the invites that start them.
-- `money` lets someone see quotes and invoices, which not everyone at a client should.
CREATE TABLE client_accounts (
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  money INTEGER NOT NULL DEFAULT 0 CHECK (money IN (0, 1)),
  invited_as TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  seen_at INTEGER,
  PRIMARY KEY (client_id, user_id)
);
CREATE INDEX client_accounts_user ON client_accounts (user_id);
CREATE INDEX client_accounts_org ON client_accounts (org_id, client_id);
CREATE TABLE client_invites (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  money INTEGER NOT NULL DEFAULT 0 CHECK (money IN (0, 1)),
  hash TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX client_invites_one ON client_invites (client_id, email);
CREATE INDEX client_invites_org ON client_invites (org_id);
CREATE INDEX client_invites_by ON client_invites (created_by);
-- When a package was put in the client's account. Empty while only the team can see it.
ALTER TABLE packages ADD COLUMN shown_at INTEGER;
