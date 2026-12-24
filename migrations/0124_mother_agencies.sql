-- Agencies that found a model first and get part of what they earn here.
CREATE TABLE mother_agencies (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, name TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL);
CREATE INDEX mother_agencies_org ON mother_agencies (org_id, name);
-- Which models, from which day, and for how much. `rate` is hundredths of a percent, of the whole fee or of this agency's own commission.
-- An agreement that is over gets a last day and stays, so what was already earned doesn't change.
CREATE TABLE mother_models (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, agency_id TEXT NOT NULL REFERENCES mother_agencies(id) ON DELETE CASCADE, model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  rate INTEGER NOT NULL CHECK (rate BETWEEN 1 AND 10000), share_of TEXT NOT NULL CHECK (share_of IN ('fee', 'commission')), from_on TEXT NOT NULL, until TEXT, CHECK (until IS NULL OR until >= from_on));
CREATE INDEX mother_models_agency ON mother_models (agency_id);
CREATE INDEX mother_models_model ON mother_models (model_id);
CREATE INDEX mother_models_org ON mother_models (org_id);
CREATE TABLE mother_payouts (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, agency_id TEXT NOT NULL REFERENCES mother_agencies(id) ON DELETE RESTRICT, amount INTEGER NOT NULL CHECK (amount > 0), paid_on TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL);
CREATE INDEX mother_payouts_agency ON mother_payouts (agency_id);
CREATE INDEX mother_payouts_org ON mother_payouts (org_id);

-- One model has one mother agency at a time.
CREATE TRIGGER mother_model_new BEFORE INSERT ON mother_models
BEGIN
  SELECT RAISE(ABORT, 'money:mother') WHERE EXISTS (SELECT 1 FROM mother_models m WHERE m.model_id = NEW.model_id AND m.from_on <= coalesce(NEW.until, '9999-12-31') AND coalesce(m.until, '9999-12-31') >= NEW.from_on);
END;
CREATE TRIGGER mother_model_end BEFORE UPDATE ON mother_models
BEGIN
  SELECT RAISE(ABORT, 'money:mother') WHERE EXISTS (SELECT 1 FROM mother_models m WHERE m.id <> NEW.id AND m.model_id = NEW.model_id AND m.from_on <= coalesce(NEW.until, '9999-12-31') AND coalesce(m.until, '9999-12-31') >= NEW.from_on);
END;
-- What each is due from issued invoices, less what was credited.
CREATE VIEW mother_earnings AS
SELECT e.id, e.org_id, m.agency_id, e.model_id, e.document_id, e.number, e.issued_on, e.bill_name, e.description, e.net, e.fee, m.rate, m.share_of,
  (CASE m.share_of WHEN 'fee' THEN e.net ELSE e.fee END * m.rate + 5000) / 10000 AS due
FROM money_earnings e JOIN mother_models m ON m.model_id = e.model_id AND m.org_id = e.org_id AND e.issued_on >= m.from_on AND (m.until IS NULL OR e.issued_on <= m.until);
CREATE TRIGGER mother_payout_new BEFORE INSERT ON mother_payouts
BEGIN
  SELECT RAISE(ABORT, 'money:mother_owed') WHERE NEW.amount > coalesce((SELECT sum(due) FROM mother_earnings WHERE org_id = NEW.org_id AND agency_id = NEW.agency_id), 0) - coalesce((SELECT sum(amount) FROM mother_payouts WHERE org_id = NEW.org_id AND agency_id = NEW.agency_id), 0);
END;
