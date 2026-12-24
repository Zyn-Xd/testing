-- A second person's yes before a pay run can be marked as paid. Off until a workspace turns it on.
CREATE TABLE pay_rules (
  org_id TEXT PRIMARY KEY REFERENCES orgs(id) ON DELETE CASCADE,
  second_person INTEGER NOT NULL DEFAULT 0 CHECK (second_person IN (0, 1)),
  updated_at INTEGER NOT NULL
);

-- Who saved the run last, and who said yes to which version of it. Saving it again makes a new version, which the yes doesn't cover.
-- The ids don't reference users: a paid run can't be changed, so clearing them would stop someone deleting their account.
ALTER TABLE pay_runs ADD COLUMN saved_by TEXT;
ALTER TABLE pay_runs ADD COLUMN approved_by TEXT;
ALTER TABLE pay_runs ADD COLUMN approved_version INTEGER;
ALTER TABLE pay_runs ADD COLUMN approved_at INTEGER;

-- Here and not only in the code, so no other way of marking a run as paid can forget it.
CREATE TRIGGER pay_run_approved BEFORE UPDATE OF state ON pay_runs
WHEN OLD.state = 'draft' AND NEW.state = 'paid' AND EXISTS (SELECT 1 FROM pay_rules WHERE org_id = OLD.org_id AND second_person = 1)
BEGIN
  SELECT RAISE(ABORT, 'payrun:unapproved') WHERE OLD.approved_version IS NOT OLD.version;
  -- The yes was for the accounts as they were. New bank details need another look.
  SELECT RAISE(ABORT, 'payrun:bank') WHERE EXISTS (SELECT 1 FROM pay_run_lines l JOIN pay_details p ON p.model_id = l.model_id WHERE l.run_id = OLD.id AND p.changed_at >= OLD.approved_at);
END;
