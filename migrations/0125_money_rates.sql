-- The agency's own price list, to build quotes and invoices from. `price` is pence, or hundredths of a percent when the unit is 'percent'.
CREATE TABLE money_rates (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, name TEXT NOT NULL,
  unit TEXT NOT NULL CHECK (unit IN ('hour', 'half day', 'day', 'job', 'percent')), price INTEGER NOT NULL CHECK (price > 0), note TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL);
CREATE INDEX money_rates_org ON money_rates (org_id, name);
