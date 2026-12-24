-- A model's development plan: goals, notes, levels over time, and feedback after work. Private until the agency shares it, except goals, which are for the model.
CREATE TABLE training_plans (
  model_id TEXT PRIMARY KEY REFERENCES models(id) ON DELETE CASCADE,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  show_levels INTEGER NOT NULL DEFAULT 0 CHECK (show_levels IN (0, 1))
);
CREATE INDEX training_plans_org ON training_plans (org_id);

CREATE TABLE training_goals (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  by_on TEXT,
  done_on TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX training_goals_model ON training_goals (model_id, done_on, by_on);
CREATE INDEX training_goals_org ON training_goals (org_id);

CREATE TABLE training_notes (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  -- 'model' means written in the model's own account. The agency always sees those.
  side TEXT NOT NULL CHECK (side IN ('agency', 'model')),
  shared INTEGER NOT NULL DEFAULT 0 CHECK (shared IN (0, 1)),
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  who TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX training_notes_model ON training_notes (model_id, created_at);
CREATE INDEX training_notes_org ON training_notes (org_id);
CREATE INDEX training_notes_user ON training_notes (user_id);

-- One row each time a level is set, so how it moved can be seen. `name` says which language or skill.
CREATE TABLE training_levels (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  area TEXT NOT NULL CHECK (area IN ('runway', 'posing', 'acting', 'language', 'skill')),
  name TEXT NOT NULL DEFAULT '' COLLATE NOCASE,
  level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 5),
  set_on TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE (model_id, area, name, set_on)
);
CREATE INDEX training_levels_org ON training_levels (org_id);

CREATE TABLE training_feedback (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  casting_id TEXT REFERENCES castings(id) ON DELETE SET NULL,
  -- What it was called when this was written, for when the job or casting is deleted.
  about TEXT NOT NULL,
  went_well TEXT NOT NULL DEFAULT '',
  to_try TEXT NOT NULL DEFAULT '',
  shared_at INTEGER,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX training_feedback_model ON training_feedback (model_id, created_at);
CREATE INDEX training_feedback_org ON training_feedback (org_id);
CREATE INDEX training_feedback_job ON training_feedback (job_id);
CREATE INDEX training_feedback_casting ON training_feedback (casting_id);
CREATE INDEX training_feedback_user ON training_feedback (user_id);
