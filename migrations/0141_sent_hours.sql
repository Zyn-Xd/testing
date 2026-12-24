-- Hours a model sends from their own account. They only count once the agency agrees, which writes them into job_hours.
CREATE TABLE sent_hours (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  day TEXT NOT NULL,
  starts TEXT NOT NULL,
  ends TEXT NOT NULL,
  break_minutes INTEGER NOT NULL DEFAULT 0 CHECK (break_minutes BETWEEN 0 AND 600),
  note TEXT NOT NULL DEFAULT '',
  -- 'saving' is the moment between someone agreeing and the hours being on the booking.
  state TEXT NOT NULL DEFAULT 'waiting' CHECK (state IN ('waiting', 'saving', 'agreed', 'refused')),
  reply TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  answered_at INTEGER
);
CREATE UNIQUE INDEX sent_hours_one ON sent_hours (job_id, model_id, day) WHERE state IN ('waiting', 'saving');
CREATE INDEX sent_hours_job ON sent_hours (job_id, model_id, day);
CREATE INDEX sent_hours_org ON sent_hours (org_id, state, created_at);
CREATE INDEX sent_hours_model ON sent_hours (model_id, day);
CREATE INDEX sent_hours_user ON sent_hours (user_id);

-- The hours and the answer are saved together: writing the line is what makes them agreed.
CREATE TRIGGER sent_hours_agreed AFTER INSERT ON job_hours
BEGIN
  UPDATE sent_hours SET state = 'agreed' WHERE job_id = NEW.job_id AND model_id = NEW.model_id AND day = NEW.day AND state = 'saving'
    AND starts = NEW.starts AND ends = NEW.ends AND break_minutes = NEW.break_minutes;
END;
-- Noting a day again normally replaces it. Hours a model sent never do.
CREATE TRIGGER sent_hours_taken BEFORE UPDATE ON job_hours
WHEN EXISTS (SELECT 1 FROM sent_hours WHERE job_id = NEW.job_id AND model_id = NEW.model_id AND day = NEW.day AND state = 'saving')
BEGIN
  SELECT RAISE(ABORT, 'sent_hours_taken');
END;
