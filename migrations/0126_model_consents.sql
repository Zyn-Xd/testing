-- What a model has agreed can be done with their image beyond a normal job, such as a digital copy of them. One row for each thing asked.
-- A yes that is taken back keeps its answer and gets `ended_at`, so there is a record of when it was in force.
CREATE TABLE model_consents (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('copy', 'edit', 'train', 'other')), who TEXT NOT NULL, what TEXT NOT NULL, pay TEXT NOT NULL, from_on TEXT NOT NULL, until TEXT NOT NULL,
  asked_at INTEGER NOT NULL, asked_by TEXT NOT NULL, answer TEXT CHECK (answer IN ('yes', 'no')), note TEXT NOT NULL DEFAULT '', answered_at INTEGER, ended_at INTEGER, CHECK (until >= from_on), CHECK (ended_at IS NULL OR answer = 'yes'));
CREATE INDEX model_consents_model ON model_consents (model_id, org_id);
CREATE INDEX model_consents_org ON model_consents (org_id, until);
