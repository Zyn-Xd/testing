-- What someone taps on a day of a booking: on the way, here, finished. Each once for a model and a day. Nobody's location is kept.
CREATE TABLE shoot_marks (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  day TEXT NOT NULL,
  step TEXT NOT NULL CHECK (step IN ('way', 'here', 'done')),
  -- When it happened, as the clock says where the workspace is. created_at is when it was written down.
  clock TEXT NOT NULL,
  by_agency INTEGER NOT NULL DEFAULT 0 CHECK (by_agency IN (0, 1)),
  created_at INTEGER NOT NULL,
  UNIQUE (job_id, model_id, day, step)
);
CREATE INDEX shoot_marks_org ON shoot_marks (org_id, day);
CREATE INDEX shoot_marks_model ON shoot_marks (model_id, day);
CREATE INDEX shoot_marks_user ON shoot_marks (user_id);
