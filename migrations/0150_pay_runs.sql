-- Paying several models at once, and the bank details they are paid to.
-- Bank details have a table of their own, so nothing that reads a model's record picks them up by accident. Only people with the money permission get them.
CREATE TABLE pay_details (
  model_id TEXT PRIMARY KEY REFERENCES models(id) ON DELETE CASCADE,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  holder TEXT NOT NULL,
  sort_code TEXT NOT NULL DEFAULT '', account_number TEXT NOT NULL DEFAULT '',
  iban TEXT NOT NULL DEFAULT '', bic TEXT NOT NULL DEFAULT '',
  -- Who typed them last. A change by the model is worth checking with them before paying.
  changed_by TEXT NOT NULL CHECK (changed_by IN ('agency', 'model')),
  changed_at INTEGER NOT NULL,
  CHECK ((sort_code <> '' AND account_number <> '' AND iban = '' AND bic = '') OR (iban <> '' AND sort_code = '' AND account_number = ''))
);
CREATE INDEX pay_details_org ON pay_details (org_id);

CREATE TABLE pay_runs (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  reference TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'paid')),
  paid_on TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  CHECK ((state = 'paid') = (paid_on IS NOT NULL))
);
CREATE INDEX pay_runs_org ON pay_runs (org_id, created_at);
-- Paying a run makes one row in money_payouts for each line, so the rule there about what a model is owed still decides.
CREATE TABLE pay_run_lines (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  run_id TEXT NOT NULL REFERENCES pay_runs(id) ON DELETE CASCADE,
  model_id TEXT REFERENCES models(id) ON DELETE SET NULL,
  model_name TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  payout_id TEXT REFERENCES money_payouts(id) ON DELETE SET NULL
);
CREATE UNIQUE INDEX pay_run_lines_once ON pay_run_lines (run_id, model_id) WHERE model_id IS NOT NULL;
CREATE INDEX pay_run_lines_run ON pay_run_lines (run_id);
CREATE INDEX pay_run_lines_org ON pay_run_lines (org_id);
CREATE INDEX pay_run_lines_model ON pay_run_lines (model_id);
CREATE INDEX pay_run_lines_payout ON pay_run_lines (payout_id);

-- A run is only paid when every line on it has its payment, for the same model and amount.
CREATE TRIGGER pay_run_state BEFORE UPDATE ON pay_runs
BEGIN
  SELECT RAISE(ABORT, 'payrun:locked') WHERE OLD.state = 'paid' AND NEW.state = 'paid';
  SELECT RAISE(ABORT, 'payrun:unpaid') WHERE OLD.state = 'draft' AND NEW.state = 'paid' AND (
    NOT EXISTS (SELECT 1 FROM pay_run_lines l WHERE l.run_id = OLD.id)
    OR EXISTS (SELECT 1 FROM pay_run_lines l LEFT JOIN money_payouts p ON p.id = l.payout_id AND p.org_id = l.org_id AND p.model_id = l.model_id AND p.amount = l.amount WHERE l.run_id = OLD.id AND p.id IS NULL));
END;
CREATE TRIGGER pay_run_gone BEFORE DELETE ON pay_runs
WHEN OLD.state = 'paid' AND EXISTS (SELECT 1 FROM orgs WHERE id = OLD.org_id)
BEGIN
  SELECT RAISE(ABORT, 'payrun:locked');
END;
CREATE TRIGGER pay_run_line_new BEFORE INSERT ON pay_run_lines
WHEN NOT EXISTS (SELECT 1 FROM pay_runs r WHERE r.id = NEW.run_id AND r.org_id = NEW.org_id AND r.state = 'draft')
BEGIN
  SELECT RAISE(ABORT, 'payrun:locked');
END;
CREATE TRIGGER pay_run_line_change BEFORE UPDATE OF id, org_id, run_id, model_name, amount ON pay_run_lines
WHEN EXISTS (SELECT 1 FROM pay_runs r WHERE r.id = OLD.run_id AND r.state = 'paid')
BEGIN
  SELECT RAISE(ABORT, 'payrun:locked');
END;
CREATE TRIGGER pay_run_line_gone BEFORE DELETE ON pay_run_lines
WHEN EXISTS (SELECT 1 FROM pay_runs r JOIN orgs o ON o.id = r.org_id WHERE r.id = OLD.run_id AND r.state = 'paid')
BEGIN
  SELECT RAISE(ABORT, 'payrun:locked');
END;
-- Someone erased has nothing left to be paid, so they leave drafts. Runs already paid keep their line, as money_payouts does.
CREATE TRIGGER pay_run_model_gone BEFORE DELETE ON models
BEGIN
  DELETE FROM pay_run_lines WHERE model_id = OLD.id AND run_id IN (SELECT id FROM pay_runs WHERE state = 'draft');
END;
