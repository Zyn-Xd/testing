-- Photographers and others the agency works with on test shoots, which build a model's portfolio.
CREATE TABLE creatives (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, name TEXT NOT NULL, craft TEXT NOT NULL CHECK (craft IN ('photographer', 'film', 'make-up', 'hair', 'styling', 'studio', 'other')),
  email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL);
CREATE INDEX creatives_org ON creatives (org_id, name);
CREATE TABLE test_shoots (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, title TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'planned' CHECK (status IN ('planned', 'done', 'cancelled')), day TEXT NOT NULL, call_time TEXT NOT NULL DEFAULT '', place TEXT NOT NULL DEFAULT '',
  use_agreed TEXT NOT NULL DEFAULT '', chaperone TEXT NOT NULL DEFAULT '', for_models TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', pictures_due TEXT, pictures_in TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE INDEX test_shoots_org ON test_shoots (org_id, day);
CREATE TABLE test_shoot_models (
  shoot_id TEXT NOT NULL REFERENCES test_shoots(id) ON DELETE CASCADE, model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, PRIMARY KEY (shoot_id, model_id));
CREATE INDEX test_shoot_models_model ON test_shoot_models (model_id);
CREATE INDEX test_shoot_models_org ON test_shoot_models (org_id);
CREATE TABLE test_shoot_creatives (
  shoot_id TEXT NOT NULL REFERENCES test_shoots(id) ON DELETE CASCADE, creative_id TEXT NOT NULL REFERENCES creatives(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, PRIMARY KEY (shoot_id, creative_id));
CREATE INDEX test_shoot_creatives_creative ON test_shoot_creatives (creative_id);
CREATE INDEX test_shoot_creatives_org ON test_shoot_creatives (org_id);
