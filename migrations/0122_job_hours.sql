-- The hours each model worked on a booking, one line for each day, and what counts as overtime on it.
CREATE TABLE job_hours (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  day TEXT NOT NULL, starts TEXT NOT NULL, ends TEXT NOT NULL, break_minutes INTEGER NOT NULL DEFAULT 0 CHECK (break_minutes BETWEEN 0 AND 600), note TEXT NOT NULL DEFAULT '', UNIQUE (job_id, model_id, day));
CREATE INDEX job_hours_model ON job_hours (model_id);
CREATE INDEX job_hours_org ON job_hours (org_id, day);
-- `claims` counts the invoices made for overtime. Setting it to nothing is refused, which stops two people billing the same hours at once.
CREATE TABLE job_hour_rules (
  job_id TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  day_minutes INTEGER NOT NULL DEFAULT 480 CHECK (day_minutes BETWEEN 30 AND 1440), rate INTEGER NOT NULL DEFAULT 10000 CHECK (rate BETWEEN 0 AND 50000),
  invoice_id TEXT REFERENCES money_documents(id) ON DELETE SET NULL, claims INTEGER NOT NULL DEFAULT 0);
CREATE INDEX job_hour_rules_org ON job_hour_rules (org_id);
CREATE INDEX job_hour_rules_invoice ON job_hour_rules (invoice_id) WHERE invoice_id IS NOT NULL;
