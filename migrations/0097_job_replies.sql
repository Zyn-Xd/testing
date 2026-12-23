-- What a model said about a job on their own page. The dates are kept, because an answer about old dates means nothing.
CREATE TABLE job_replies (
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  answer TEXT NOT NULL CHECK (answer IN ('yes', 'no')), note TEXT NOT NULL DEFAULT '', starts_on TEXT, ends_on TEXT, answered_at INTEGER NOT NULL, PRIMARY KEY (job_id, model_id));
CREATE INDEX job_replies_model ON job_replies (org_id, model_id);
