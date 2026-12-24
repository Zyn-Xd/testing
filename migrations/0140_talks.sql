-- Messages between an agency and one model or one client, read and answered in their own account. Nothing goes out by email.
CREATE TABLE talks (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  model_id TEXT REFERENCES models(id) ON DELETE CASCADE,
  client_id TEXT REFERENCES clients(id) ON DELETE CASCADE,
  job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  subject TEXT NOT NULL,
  -- 1 means only people who see money at the agency can read it.
  money INTEGER NOT NULL DEFAULT 0 CHECK (money IN (0, 1)),
  last_side TEXT NOT NULL CHECK (last_side IN ('agency', 'them')),
  last_at INTEGER NOT NULL,
  closed_at INTEGER,
  created_at INTEGER NOT NULL,
  CHECK ((model_id IS NULL) <> (client_id IS NULL))
);
CREATE INDEX talks_org ON talks (org_id, last_at);
CREATE INDEX talks_model ON talks (model_id, last_at);
CREATE INDEX talks_client ON talks (client_id, last_at);
CREATE INDEX talks_job ON talks (job_id);

CREATE TABLE talk_lines (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  talk_id TEXT NOT NULL REFERENCES talks(id) ON DELETE CASCADE,
  side TEXT NOT NULL CHECK (side IN ('agency', 'them')),
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  who TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX talk_lines_talk ON talk_lines (talk_id, created_at);
CREATE INDEX talk_lines_org ON talk_lines (org_id);
CREATE INDEX talk_lines_user ON talk_lines (user_id);

CREATE TABLE talk_seen (
  talk_id TEXT NOT NULL REFERENCES talks(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  seen_at INTEGER NOT NULL,
  PRIMARY KEY (talk_id, user_id)
);
CREATE INDEX talk_seen_user ON talk_seen (user_id);
CREATE INDEX talk_seen_org ON talk_seen (org_id);

-- Who spoke last decides whose turn it is. A new message opens a closed conversation again.
CREATE TRIGGER talk_said AFTER INSERT ON talk_lines
BEGIN
  UPDATE talks SET last_side = NEW.side, last_at = NEW.created_at, closed_at = NULL WHERE id = NEW.talk_id;
END;
-- Taking back the only message takes the conversation with it.
CREATE TRIGGER talk_unsaid AFTER DELETE ON talk_lines
BEGIN
  DELETE FROM talks WHERE id = OLD.talk_id AND NOT EXISTS (SELECT 1 FROM talk_lines WHERE talk_id = OLD.talk_id);
  UPDATE talks SET (last_side, last_at) = (SELECT side, created_at FROM talk_lines WHERE talk_id = OLD.talk_id ORDER BY created_at DESC, rowid DESC LIMIT 1) WHERE id = OLD.talk_id;
END;
