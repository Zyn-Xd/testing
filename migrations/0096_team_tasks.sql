-- Things to do that anyone on the team can take on. Client follow-ups stay in client_tasks.
CREATE TABLE team_tasks (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, title TEXT NOT NULL, due_on TEXT,
  for_user TEXT REFERENCES users(id) ON DELETE SET NULL, by_user TEXT REFERENCES users(id) ON DELETE SET NULL, created_at INTEGER NOT NULL, done_at INTEGER);
CREATE INDEX team_tasks_open ON team_tasks (org_id, done_at, due_on);
