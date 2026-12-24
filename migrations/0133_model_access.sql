-- What an agency lets its models see in their own accounts. No row means nothing extra.
CREATE TABLE model_access (
  org_id TEXT PRIMARY KEY REFERENCES orgs(id) ON DELETE CASCADE,
  show_pay INTEGER NOT NULL DEFAULT 0 CHECK (show_pay IN (0, 1)),
  updated_at INTEGER NOT NULL
);
