-- Invoices sent again every so often. next_on is when the next copy is due, and month_day the day it should fall on, for months too short to have it.
CREATE TABLE money_repeats (invoice_id TEXT PRIMARY KEY REFERENCES money_documents(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, every_months INTEGER NOT NULL CHECK (every_months IN (1, 3, 6, 12)), next_on TEXT NOT NULL, month_day INTEGER NOT NULL CHECK (month_day BETWEEN 1 AND 31), created_at INTEGER NOT NULL);
CREATE INDEX money_repeats_due ON money_repeats (org_id, next_on);
