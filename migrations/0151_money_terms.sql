-- Credit terms for clients, money off a line, and which number invoices start from.
-- How much a client may owe at once, and whether to stop working for them for now. It warns people and never blocks them.
CREATE TABLE client_credit (
  client_id TEXT PRIMARY KEY REFERENCES clients(id) ON DELETE CASCADE,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  credit_limit INTEGER CHECK (credit_limit >= 0),
  on_stop INTEGER NOT NULL DEFAULT 0 CHECK (on_stop IN (0, 1)),
  reason TEXT NOT NULL DEFAULT '',
  updated_at INTEGER NOT NULL
);
CREATE INDEX client_credit_org ON client_credit (org_id);

-- For finding a booking's invoices. The older index leaves voided ones out, so it can't be used for that.
CREATE INDEX money_documents_from_job ON money_documents (from_job_id) WHERE from_job_id IS NOT NULL;

-- Money off is worked into the price each, so every sum built on unit_price (tax, commission, credits) stays as it was. These two keep what to show.
ALTER TABLE money_lines ADD COLUMN full_price INTEGER;
ALTER TABLE money_lines ADD COLUMN discount INTEGER NOT NULL DEFAULT 0 CHECK (discount BETWEEN 0 AND 10000);
CREATE TRIGGER money_line_discount_new BEFORE INSERT ON money_lines
WHEN NEW.discount <> 0 OR NEW.full_price IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'money:discount') WHERE NEW.discount = 0 OR NEW.full_price IS NULL OR NEW.unit_price <> NEW.full_price - (NEW.full_price * NEW.discount + 5000) / 10000;
END;
CREATE TRIGGER money_line_discount_change BEFORE UPDATE OF discount, full_price, unit_price ON money_lines
BEGIN
  SELECT RAISE(ABORT, 'money:locked') WHERE EXISTS (SELECT 1 FROM money_documents d WHERE d.id = OLD.document_id AND d.state <> 'draft');
  SELECT RAISE(ABORT, 'money:discount') WHERE (NEW.discount <> 0 OR NEW.full_price IS NOT NULL) AND (NEW.discount = 0 OR NEW.full_price IS NULL OR NEW.unit_price <> NEW.full_price - (NEW.full_price * NEW.discount + 5000) / 10000);
END;

-- For a business that already sent invoices from somewhere else. It can't move once the first one here has its number.
CREATE TABLE money_numbers (
  org_id TEXT PRIMARY KEY REFERENCES orgs(id) ON DELETE CASCADE,
  first_invoice INTEGER NOT NULL CHECK (first_invoice BETWEEN 1 AND 1000000)
);
CREATE TRIGGER money_numbers_new BEFORE INSERT ON money_numbers
BEGIN
  SELECT RAISE(ABORT, 'money:started') WHERE EXISTS (SELECT 1 FROM money_documents WHERE org_id = NEW.org_id AND kind = 'invoice' AND number IS NOT NULL);
END;
CREATE TRIGGER money_numbers_change BEFORE UPDATE ON money_numbers
BEGIN
  SELECT RAISE(ABORT, 'money:started') WHERE EXISTS (SELECT 1 FROM money_documents WHERE org_id = OLD.org_id AND kind = 'invoice' AND number IS NOT NULL);
END;
CREATE TRIGGER money_numbers_gone BEFORE DELETE ON money_numbers
WHEN EXISTS (SELECT 1 FROM orgs WHERE id = OLD.org_id)
BEGIN
  SELECT RAISE(ABORT, 'money:started') WHERE EXISTS (SELECT 1 FROM money_documents WHERE org_id = OLD.org_id AND kind = 'invoice' AND number IS NOT NULL);
END;

-- The rule for issuing from 0050 again, word for word, except that the first invoice's number can be chosen.
DROP TRIGGER money_document_issue;
CREATE TRIGGER money_document_issue BEFORE UPDATE OF state ON money_documents
WHEN OLD.state = 'draft' AND NEW.state = 'issued'
BEGIN
  SELECT RAISE(ABORT, 'money:number') WHERE NEW.number IS NOT coalesce(
    (SELECT max(number) + 1 FROM money_documents WHERE org_id = NEW.org_id AND kind = NEW.kind),
    (SELECT first_invoice FROM money_numbers WHERE org_id = NEW.org_id AND NEW.kind = 'invoice'), 1);
  SELECT RAISE(ABORT, 'money:empty') WHERE NEW.total <= 0;
  SELECT RAISE(ABORT, 'money:sums') WHERE (NEW.net, NEW.tax) IS NOT (SELECT sum(net), sum(tax) FROM money_lines WHERE document_id = NEW.id);
  SELECT RAISE(ABORT, 'money:credit') WHERE NEW.kind = 'credit' AND (
    NOT EXISTS (SELECT 1 FROM money_documents i WHERE i.id = NEW.credits_id AND i.org_id = NEW.org_id AND i.kind = 'invoice' AND i.state = 'issued')
    OR EXISTS (
      SELECT 1 FROM money_lines l LEFT JOIN money_lines o ON o.id = l.credits_line_id AND o.document_id = NEW.credits_id
      WHERE l.document_id = NEW.id AND (o.id IS NULL
        OR (SELECT sum(c.net) FROM money_lines c JOIN money_documents n ON n.id = c.document_id WHERE c.credits_line_id = o.id AND (n.state = 'issued' OR n.id = NEW.id)) > o.net
        OR (SELECT sum(c.tax) FROM money_lines c JOIN money_documents n ON n.id = c.document_id WHERE c.credits_line_id = o.id AND (n.state = 'issued' OR n.id = NEW.id)) > o.tax)));
END;
