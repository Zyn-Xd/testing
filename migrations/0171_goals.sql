-- What an agency hopes to reach in a year ("2026") or a month ("2026-05"). Amounts are whole pence or cents.
CREATE TABLE goals (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('commission', 'invoiced', 'bookings', 'faces')),
  period TEXT NOT NULL,
  target INTEGER NOT NULL CHECK (target > 0),
  created_at INTEGER NOT NULL,
  UNIQUE (org_id, period, kind)
);
