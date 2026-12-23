-- The kinds of notification someone has turned off in a workspace. No row means they want it.
CREATE TABLE team_notice_off (org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, kind TEXT NOT NULL, PRIMARY KEY (org_id, user_id, kind));
