-- Ways back into an account, and a second step when signing in. Codes are kept only as hashes.
CREATE TABLE recovery_codes (hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at INTEGER NOT NULL, used_at INTEGER);
CREATE INDEX recovery_codes_user ON recovery_codes (user_id);
-- `on_at` is empty until the first code from the app has been checked. `last_step` stops a code being used twice.
CREATE TABLE two_step (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, secret TEXT NOT NULL, on_at INTEGER, last_step INTEGER NOT NULL DEFAULT 0);
