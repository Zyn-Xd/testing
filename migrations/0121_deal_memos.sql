-- What a model was told about one job before agreeing to it. The words are kept as they were sent, so a later change to the booking can't change what was agreed.
CREATE TABLE deal_memos (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  body TEXT NOT NULL, sent_at INTEGER NOT NULL, sent_by TEXT NOT NULL,
  answer TEXT CHECK (answer IN ('yes', 'no')), note TEXT NOT NULL DEFAULT '', answered_at INTEGER, withdrawn_at INTEGER);
CREATE INDEX deal_memos_job ON deal_memos (job_id, model_id, sent_at);
CREATE INDEX deal_memos_model ON deal_memos (model_id, org_id);
CREATE INDEX deal_memos_org ON deal_memos (org_id, answer);
