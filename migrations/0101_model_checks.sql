-- What staff have seen and checked about a model, by whom and until when it counts. One line for each kind; the history is in the activity list.
CREATE TABLE model_checks (
  model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('identity', 'work', 'guardian', 'licence')), checked_on TEXT NOT NULL, until TEXT, note TEXT NOT NULL DEFAULT '', checked_by TEXT NOT NULL, PRIMARY KEY (model_id, kind));
CREATE INDEX model_checks_until ON model_checks (org_id, until);
