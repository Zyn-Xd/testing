-- Invites are private links tied to one email address. Only the link's hash is kept.
CREATE TABLE team_invites (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, email TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('owner', 'manager', 'booker', 'viewer')), hash TEXT NOT NULL UNIQUE, created_by TEXT REFERENCES users(id) ON DELETE SET NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, used_at INTEGER, used_by TEXT REFERENCES users(id) ON DELETE SET NULL, cancelled_at INTEGER);
CREATE INDEX team_invites_org ON team_invites (org_id, created_at);

CREATE TABLE team_announcements (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, user_id TEXT REFERENCES users(id) ON DELETE SET NULL, title TEXT NOT NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX team_announcements_org ON team_announcements (org_id, created_at);

-- One row for each person told. path is the page inside the workspace, so it survives a change of address.
CREATE TABLE team_notices (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, announcement_id TEXT REFERENCES team_announcements(id) ON DELETE CASCADE, text TEXT NOT NULL, path TEXT NOT NULL, created_at INTEGER NOT NULL, read_at INTEGER);
CREATE INDEX team_notices_person ON team_notices (org_id, user_id, created_at);
CREATE INDEX team_notices_announcement ON team_notices (announcement_id);

-- What user_sessions doesn't say: which device a sign-in is on.
CREATE TABLE account_devices (hash TEXT PRIMARY KEY REFERENCES user_sessions(hash) ON DELETE CASCADE, name TEXT NOT NULL, seen_at INTEGER NOT NULL);

-- Always empty. Trying to add a row fails, which undoes the whole batch when the change before it touched nothing.
CREATE TABLE team_guard (ok INTEGER NOT NULL CONSTRAINT team_nothing_changed CHECK (ok = 1));
