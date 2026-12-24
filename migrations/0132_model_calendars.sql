-- A calendar a model's phone can follow. It belongs to their account, so it stops when the account is closed.
CREATE TABLE model_calendars (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  hash TEXT NOT NULL UNIQUE,
  expires_on TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY (model_id, user_id) REFERENCES model_accounts(model_id, user_id) ON DELETE CASCADE
);
CREATE INDEX model_calendars_account ON model_calendars (model_id, user_id);
CREATE INDEX model_calendars_org ON model_calendars (org_id);
