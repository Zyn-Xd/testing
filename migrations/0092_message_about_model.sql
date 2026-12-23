-- The model a website message asks about, when it was sent from that model's page.
ALTER TABLE site_messages ADD COLUMN model_id TEXT REFERENCES models(id) ON DELETE SET NULL;
CREATE INDEX site_messages_model ON site_messages (model_id);
