-- Private links to a model's comp card, for sending to a client.
CREATE TABLE card_links (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE, hash TEXT NOT NULL UNIQUE, expires_on TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX card_links_model ON card_links (org_id, model_id);
