-- Quotes, invoices, credit notes, payments, expenses and what models are owed.
-- Amounts are whole pence. Rates and quantities are hundredths: 2000 is 20%, 150 is 1.5 days.
-- Rules that two requests could break by arriving together are triggers, so a whole batch is undone when one is broken.
-- Their messages start with "money:" and are turned into words in lib/platform/money/change.ts.
CREATE TABLE money_settings (
  org_id TEXT PRIMARY KEY REFERENCES orgs(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '', tax_number TEXT NOT NULL DEFAULT '', payment_details TEXT NOT NULL DEFAULT '',
  tax_rate INTEGER NOT NULL DEFAULT 0 CHECK (tax_rate BETWEEN 0 AND 10000),
  due_days INTEGER NOT NULL DEFAULT 30 CHECK (due_days BETWEEN 0 AND 365),
  terms TEXT NOT NULL DEFAULT '',
  commission INTEGER NOT NULL DEFAULT 0 CHECK (commission BETWEEN 0 AND 10000),
  updated_at INTEGER NOT NULL
);

CREATE TABLE money_documents (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('quote', 'invoice', 'credit')),
  state TEXT NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'issued', 'accepted', 'declined', 'void')),
  number INTEGER,
  currency TEXT NOT NULL,
  client_id TEXT REFERENCES clients(id) ON DELETE SET NULL,
  job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  from_job_id TEXT, from_quote_id TEXT, credits_id TEXT,
  bill_name TEXT NOT NULL DEFAULT '', bill_details TEXT NOT NULL DEFAULT '', reference TEXT NOT NULL DEFAULT '',
  seller TEXT NOT NULL DEFAULT '',
  issued_on TEXT, due_on TEXT,
  notes TEXT NOT NULL DEFAULT '', terms TEXT NOT NULL DEFAULT '',
  net INTEGER NOT NULL DEFAULT 0, tax INTEGER NOT NULL DEFAULT 0, total INTEGER NOT NULL DEFAULT 0,
  answered_by TEXT NOT NULL DEFAULT '', answered_at INTEGER, void_reason TEXT NOT NULL DEFAULT '',
  version INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
  CHECK ((state = 'draft') = (number IS NULL)),
  CHECK (total = net + tax),
  CHECK ((kind = 'credit') = (credits_id IS NOT NULL))
);
CREATE UNIQUE INDEX money_documents_number ON money_documents (org_id, kind, number) WHERE number IS NOT NULL;
CREATE UNIQUE INDEX money_documents_job ON money_documents (org_id, from_job_id) WHERE from_job_id IS NOT NULL AND state <> 'void';
CREATE UNIQUE INDEX money_documents_quote ON money_documents (org_id, from_quote_id) WHERE from_quote_id IS NOT NULL AND state <> 'void';
CREATE INDEX money_documents_list ON money_documents (org_id, kind, created_at);
CREATE INDEX money_documents_credits ON money_documents (credits_id) WHERE credits_id IS NOT NULL;
CREATE INDEX money_documents_client ON money_documents (client_id);
CREATE INDEX money_documents_job_id ON money_documents (job_id);

-- The checks on net and tax are the rounding rule in lib/platform/money/sums.ts. A credit's tax is a share of the original's, so it's worked out there.
CREATE TABLE money_lines (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  document_id TEXT NOT NULL REFERENCES money_documents(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  description TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
  tax_rate INTEGER NOT NULL CHECK (tax_rate BETWEEN 0 AND 10000),
  net INTEGER NOT NULL, tax INTEGER NOT NULL,
  model_id TEXT REFERENCES models(id) ON DELETE SET NULL,
  commission INTEGER NOT NULL DEFAULT 0 CHECK (commission BETWEEN 0 AND 10000),
  expense_id TEXT REFERENCES money_expenses(id) ON DELETE SET NULL,
  credits_line_id TEXT,
  CHECK (net = (quantity * unit_price + 50) / 100),
  CHECK (tax >= 0 AND (credits_line_id IS NOT NULL OR tax = (net * tax_rate + 5000) / 10000))
);
CREATE INDEX money_lines_document ON money_lines (document_id, position);
CREATE INDEX money_lines_model ON money_lines (org_id, model_id) WHERE model_id IS NOT NULL;
CREATE INDEX money_lines_expense ON money_lines (expense_id) WHERE expense_id IS NOT NULL;
CREATE INDEX money_lines_credits ON money_lines (credits_line_id) WHERE credits_line_id IS NOT NULL;

CREATE TABLE money_payments (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  invoice_id TEXT NOT NULL REFERENCES money_documents(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('payment', 'refund')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  paid_on TEXT NOT NULL, method TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL
);
CREATE INDEX money_payments_invoice ON money_payments (invoice_id);
CREATE INDEX money_payments_day ON money_payments (org_id, paid_on);

CREATE TABLE money_expenses (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  spent_on TEXT NOT NULL, category TEXT NOT NULL, supplier TEXT NOT NULL DEFAULT '', description TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  rebill INTEGER NOT NULL DEFAULT 0 CHECK (rebill IN (0, 1)),
  client_id TEXT REFERENCES clients(id) ON DELETE SET NULL,
  job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL
);
CREATE INDEX money_expenses_day ON money_expenses (org_id, spent_on);
CREATE INDEX money_expenses_client ON money_expenses (client_id);
CREATE INDEX money_expenses_job ON money_expenses (job_id);

CREATE TABLE money_payouts (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  model_id TEXT REFERENCES models(id) ON DELETE SET NULL,
  model_name TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount > 0),
  paid_on TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL
);
CREATE INDEX money_payouts_model ON money_payouts (org_id, model_id);

CREATE TABLE money_links (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  document_id TEXT NOT NULL REFERENCES money_documents(id) ON DELETE CASCADE,
  hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL, cancelled_at INTEGER, created_at INTEGER NOT NULL
);
CREATE INDEX money_links_document ON money_links (document_id);

-- Every invoice with what has been paid (less refunds), credited, and is still owed. A balance below zero is owed back to the client.
CREATE VIEW money_invoices AS
SELECT s.*, s.total - s.credited - s.paid AS balance FROM (
  SELECT d.*,
    coalesce((SELECT sum(CASE p.kind WHEN 'payment' THEN p.amount ELSE -p.amount END) FROM money_payments p WHERE p.invoice_id = d.id), 0) AS paid,
    coalesce((SELECT sum(c.total) FROM money_documents c WHERE c.credits_id = d.id AND c.state = 'issued'), 0) AS credited
  FROM money_documents d WHERE d.kind = 'invoice'
) s;

-- What each model earned on each issued invoice line: the net amount still charged, less commission.
CREATE VIEW money_earnings AS
SELECT e.*, (e.net * e.commission + 5000) / 10000 AS fee, e.net - (e.net * e.commission + 5000) / 10000 AS share FROM (
  SELECT l.id, l.org_id, l.model_id, l.document_id, l.position, l.description, l.commission, d.number, d.issued_on, d.bill_name,
    l.net - coalesce((SELECT sum(c.net) FROM money_lines c JOIN money_documents n ON n.id = c.document_id WHERE c.credits_line_id = l.id AND n.state = 'issued'), 0) AS net
  FROM money_lines l JOIN money_documents d ON d.id = l.document_id
  WHERE l.model_id IS NOT NULL AND d.kind = 'invoice' AND d.state = 'issued'
) e;

CREATE TRIGGER money_document_new BEFORE INSERT ON money_documents
BEGIN
  SELECT RAISE(ABORT, 'money:state') WHERE NEW.state <> 'draft';
  SELECT RAISE(ABORT, 'money:quote') WHERE NEW.from_quote_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM money_documents q WHERE q.id = NEW.from_quote_id AND q.org_id = NEW.org_id AND q.kind = 'quote' AND q.state = 'accepted');
END;

-- Every change names the version it was based on, so nobody writes over what they haven't seen.
CREATE TRIGGER money_document_change BEFORE UPDATE OF org_id, kind, state, number, currency, from_job_id, from_quote_id, credits_id, bill_name, bill_details, reference, seller, issued_on, due_on, notes, terms, net, tax, total, answered_by, answered_at, void_reason, version ON money_documents
BEGIN
  SELECT RAISE(ABORT, 'money:state') WHERE NOT (
    NEW.state = OLD.state
    OR (OLD.state = 'draft' AND NEW.state = 'issued')
    OR (OLD.kind = 'quote' AND OLD.state = 'issued' AND NEW.state IN ('accepted', 'declined'))
    OR (OLD.kind = 'quote' AND OLD.state IN ('issued', 'accepted') AND NEW.state = 'void')
    OR (OLD.kind = 'invoice' AND OLD.state = 'issued' AND NEW.state = 'void'));
  SELECT RAISE(ABORT, 'money:locked') WHERE OLD.state <> 'draft' AND (
    (NEW.org_id, NEW.kind, NEW.number, NEW.currency, NEW.from_job_id, NEW.from_quote_id, NEW.credits_id, NEW.bill_name, NEW.bill_details, NEW.reference, NEW.seller, NEW.issued_on, NEW.due_on, NEW.notes, NEW.terms, NEW.net, NEW.tax, NEW.total)
    IS NOT (OLD.org_id, OLD.kind, OLD.number, OLD.currency, OLD.from_job_id, OLD.from_quote_id, OLD.credits_id, OLD.bill_name, OLD.bill_details, OLD.reference, OLD.seller, OLD.issued_on, OLD.due_on, OLD.notes, OLD.terms, OLD.net, OLD.tax, OLD.total)
    OR (NEW.state = OLD.state AND (NEW.answered_by, NEW.answered_at, NEW.void_reason) IS NOT (OLD.answered_by, OLD.answered_at, OLD.void_reason)));
  SELECT RAISE(ABORT, 'money:stale') WHERE NEW.version <> OLD.version + 1;
END;

-- A deleted client or booking lets go of its documents. Nothing else may move an issued one.
CREATE TRIGGER money_document_moved BEFORE UPDATE OF client_id, job_id ON money_documents
WHEN OLD.state <> 'draft' AND ((NEW.client_id IS NOT NULL AND NEW.client_id IS NOT OLD.client_id) OR (NEW.job_id IS NOT NULL AND NEW.job_id IS NOT OLD.job_id))
BEGIN
  SELECT RAISE(ABORT, 'money:locked');
END;

CREATE TRIGGER money_document_issue BEFORE UPDATE OF state ON money_documents
WHEN OLD.state = 'draft' AND NEW.state = 'issued'
BEGIN
  SELECT RAISE(ABORT, 'money:number') WHERE NEW.number IS NOT (SELECT coalesce(max(number), 0) + 1 FROM money_documents WHERE org_id = NEW.org_id AND kind = NEW.kind);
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

CREATE TRIGGER money_document_void BEFORE UPDATE OF state ON money_documents
WHEN OLD.state <> 'void' AND NEW.state = 'void'
BEGIN
  SELECT RAISE(ABORT, 'money:paid') WHERE EXISTS (SELECT 1 FROM money_invoices i WHERE i.id = OLD.id AND i.paid <> 0);
  SELECT RAISE(ABORT, 'money:credited') WHERE EXISTS (SELECT 1 FROM money_documents c WHERE c.credits_id = OLD.id AND c.state = 'issued');
  SELECT RAISE(ABORT, 'money:invoiced') WHERE EXISTS (SELECT 1 FROM money_documents i WHERE i.from_quote_id = OLD.id AND i.org_id = OLD.org_id AND i.state <> 'void');
END;

-- Issued documents stay for good, unless the whole workspace goes.
CREATE TRIGGER money_document_gone BEFORE DELETE ON money_documents
WHEN OLD.state <> 'draft' AND EXISTS (SELECT 1 FROM orgs WHERE id = OLD.org_id)
BEGIN
  SELECT RAISE(ABORT, 'money:locked');
END;

CREATE TRIGGER money_line_new BEFORE INSERT ON money_lines
BEGIN
  SELECT RAISE(ABORT, 'money:locked') WHERE NOT EXISTS (SELECT 1 FROM money_documents d WHERE d.id = NEW.document_id AND d.org_id = NEW.org_id AND d.state = 'draft');
  SELECT RAISE(ABORT, 'money:expense') WHERE NEW.expense_id IS NOT NULL AND EXISTS (SELECT 1 FROM money_lines l JOIN money_documents d ON d.id = l.document_id WHERE l.expense_id = NEW.expense_id AND d.state <> 'void');
END;
CREATE TRIGGER money_line_change BEFORE UPDATE OF id, org_id, document_id, position, description, quantity, unit_price, tax_rate, net, tax, commission, credits_line_id ON money_lines
WHEN EXISTS (SELECT 1 FROM money_documents d WHERE d.id = OLD.document_id AND d.state <> 'draft')
BEGIN
  SELECT RAISE(ABORT, 'money:locked');
END;
CREATE TRIGGER money_line_gone BEFORE DELETE ON money_lines
WHEN EXISTS (SELECT 1 FROM money_documents d JOIN orgs o ON o.id = d.org_id WHERE d.id = OLD.document_id AND d.state <> 'draft')
BEGIN
  SELECT RAISE(ABORT, 'money:locked');
END;

CREATE TRIGGER money_payment_new BEFORE INSERT ON money_payments
BEGIN
  SELECT RAISE(ABORT, 'money:unpayable') WHERE NOT EXISTS (SELECT 1 FROM money_documents d WHERE d.id = NEW.invoice_id AND d.org_id = NEW.org_id AND d.kind = 'invoice' AND d.state = 'issued');
  SELECT RAISE(ABORT, 'money:over') WHERE NEW.kind = 'payment' AND NEW.amount > (SELECT balance FROM money_invoices WHERE id = NEW.invoice_id);
  SELECT RAISE(ABORT, 'money:refund') WHERE NEW.kind = 'refund' AND NEW.amount > (SELECT paid FROM money_invoices WHERE id = NEW.invoice_id);
END;
CREATE TRIGGER money_payment_gone BEFORE DELETE ON money_payments
WHEN OLD.kind = 'payment' AND OLD.amount > (SELECT paid FROM money_invoices WHERE id = OLD.invoice_id) AND EXISTS (SELECT 1 FROM orgs WHERE id = OLD.org_id)
BEGIN
  SELECT RAISE(ABORT, 'money:refund');
END;

CREATE TRIGGER money_expense_change BEFORE UPDATE OF spent_on, category, supplier, description, amount, rebill ON money_expenses
WHEN EXISTS (SELECT 1 FROM money_lines l JOIN money_documents d ON d.id = l.document_id WHERE l.expense_id = OLD.id AND d.state <> 'void')
BEGIN
  SELECT RAISE(ABORT, 'money:billed');
END;
CREATE TRIGGER money_expense_gone BEFORE DELETE ON money_expenses
WHEN EXISTS (SELECT 1 FROM orgs WHERE id = OLD.org_id) AND EXISTS (SELECT 1 FROM money_lines l JOIN money_documents d ON d.id = l.document_id WHERE l.expense_id = OLD.id AND d.state <> 'void')
BEGIN
  SELECT RAISE(ABORT, 'money:billed');
END;

CREATE TRIGGER money_payout_new BEFORE INSERT ON money_payouts
BEGIN
  SELECT RAISE(ABORT, 'money:owed') WHERE NEW.amount >
    coalesce((SELECT sum(share) FROM money_earnings WHERE org_id = NEW.org_id AND model_id = NEW.model_id), 0)
    - coalesce((SELECT sum(amount) FROM money_payouts WHERE org_id = NEW.org_id AND model_id = NEW.model_id), 0);
END;
