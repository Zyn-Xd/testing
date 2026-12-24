-- Accounts for models: who can sign in as which model, and the invites that start them.
-- A parent or guardian can have their own account beside a young model's.
CREATE TABLE model_accounts (
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  who TEXT NOT NULL CHECK (who IN ('model', 'guardian')),
  created_at INTEGER NOT NULL,
  seen_at INTEGER,
  PRIMARY KEY (model_id, user_id)
);
CREATE INDEX model_accounts_user ON model_accounts (user_id);
CREATE INDEX model_accounts_org ON model_accounts (org_id, model_id);
-- An invite is deleted when it is used or cancelled. What happened stays in the workspace's history.
CREATE TABLE model_invites (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  who TEXT NOT NULL CHECK (who IN ('model', 'guardian')),
  hash TEXT NOT NULL UNIQUE,
  created_by TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX model_invites_one ON model_invites (model_id, email);
CREATE INDEX model_invites_org ON model_invites (org_id);
CREATE INDEX model_invites_by ON model_invites (created_by);
