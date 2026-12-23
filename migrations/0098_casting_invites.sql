-- Models asked to come to a casting. It shows on their own page until the casting closes.
CREATE TABLE casting_invites (
  person_id TEXT PRIMARY KEY REFERENCES casting_people(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, invited_at INTEGER NOT NULL,
  answer TEXT CHECK (answer IN ('yes', 'no')), note TEXT NOT NULL DEFAULT '', answered_at INTEGER);
