-- What's new for a model, shown on the first page of their account. `about` is the record it's about, so the same news isn't told twice.
CREATE TABLE model_news (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  about TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL,
  path TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX model_news_model ON model_news (model_id, created_at);
CREATE INDEX model_news_org ON model_news (org_id);
