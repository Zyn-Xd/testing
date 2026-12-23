-- When an announcement's words were last changed. Empty when they never were.
ALTER TABLE team_announcements ADD COLUMN edited_at INTEGER;
