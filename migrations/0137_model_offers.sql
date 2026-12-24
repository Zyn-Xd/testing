-- What models send from their own account for the agency to accept or turn down: new photos, and changes to their details or measurements.
-- A row is only here while it waits. Accepting copies it into the model's record.
CREATE TABLE model_offers (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  note TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE INDEX model_offers_model ON model_offers (model_id, created_at);
CREATE INDEX model_offers_org ON model_offers (org_id, created_at);
CREATE TABLE model_offer_files (
  offer_id TEXT NOT NULL REFERENCES model_offers(id) ON DELETE CASCADE,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  size TEXT NOT NULL CHECK (size IN ('big', 'small')),
  type TEXT NOT NULL,
  body TEXT NOT NULL,
  PRIMARY KEY (offer_id, size)
);
CREATE INDEX model_offer_files_org ON model_offer_files (org_id);
-- One of each kind waits at a time, so sending again replaces it. `changes` is JSON with only what would change.
CREATE TABLE model_updates (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('details', 'measurements')),
  changes TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (model_id, kind)
);
CREATE INDEX model_updates_org ON model_updates (org_id, created_at);
