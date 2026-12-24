-- People someone noticed who might become models. They haven't asked to be here, so little is kept, and deleting one leaves nothing behind.
CREATE TABLE scouted (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, name TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', social TEXT NOT NULL DEFAULT '',
  found_at TEXT NOT NULL DEFAULT '', found_by TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '', born_on TEXT, guardian_name TEXT NOT NULL DEFAULT '', guardian_contact TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '',
  stage TEXT NOT NULL DEFAULT 'spotted' CHECK (stage IN ('spotted', 'contacted', 'meeting', 'offered', 'signed', 'passed')), next_on TEXT, next_what TEXT NOT NULL DEFAULT '',
  model_id TEXT REFERENCES models(id) ON DELETE CASCADE, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE INDEX scouted_org ON scouted (org_id, stage, updated_at);
CREATE INDEX scouted_next ON scouted (org_id, next_on) WHERE next_on IS NOT NULL;
CREATE INDEX scouted_model ON scouted (model_id) WHERE model_id IS NOT NULL;
-- What was said and when.
CREATE TABLE scouted_log (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, person_id TEXT NOT NULL REFERENCES scouted(id) ON DELETE CASCADE, said_by TEXT NOT NULL, said TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX scouted_log_person ON scouted_log (person_id, created_at);
CREATE INDEX scouted_log_org ON scouted_log (org_id);
