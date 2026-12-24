-- Costs a model paid for work and asks the agency to pay back. The receipt is one of the files. Once agreed, it counts as one of the agency's expenses too.
CREATE TABLE model_claims (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  file_id TEXT REFERENCES files(id) ON DELETE SET NULL,
  expense_id TEXT REFERENCES money_expenses(id) ON DELETE SET NULL,
  what TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  spent_on TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'waiting' CHECK (state IN ('waiting', 'agreed', 'refused', 'paid')),
  reply TEXT NOT NULL DEFAULT '',
  paid_on TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX model_claims_org ON model_claims (org_id, state, spent_on);
CREATE INDEX model_claims_model ON model_claims (model_id, spent_on);
CREATE INDEX model_claims_job ON model_claims (job_id);
CREATE INDEX model_claims_file ON model_claims (file_id);
CREATE INDEX model_claims_expense ON model_claims (expense_id);
