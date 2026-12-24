-- Money that comes off what a model is owed: advances they were given early, and costs the agency paid for them.
CREATE TABLE money_charges (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, model_id TEXT REFERENCES models(id) ON DELETE SET NULL, model_name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('advance', 'cost')), what TEXT NOT NULL, amount INTEGER NOT NULL CHECK (amount > 0), charged_on TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX money_charges_model ON money_charges (org_id, model_id);
CREATE INDEX money_charges_only_model ON money_charges (model_id);
-- A payment can't be more than what is left after them. This replaces the rule from 0050.
DROP TRIGGER money_payout_new;
CREATE TRIGGER money_payout_new BEFORE INSERT ON money_payouts
BEGIN
  SELECT RAISE(ABORT, 'money:owed') WHERE NEW.amount >
    coalesce((SELECT sum(share) FROM money_earnings WHERE org_id = NEW.org_id AND model_id = NEW.model_id), 0)
    - coalesce((SELECT sum(amount) FROM money_payouts WHERE org_id = NEW.org_id AND model_id = NEW.model_id), 0)
    - coalesce((SELECT sum(amount) FROM money_charges WHERE org_id = NEW.org_id AND model_id = NEW.model_id), 0);
END;
