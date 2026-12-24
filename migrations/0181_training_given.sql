-- Which models were given which guides, and how far each has got.
CREATE TABLE training_given (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  guide_id TEXT NOT NULL REFERENCES training_guides(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  finish_by TEXT,
  given_at INTEGER NOT NULL,
  -- Set once every lesson has been read, and never taken off again by an edit.
  finished_at INTEGER,
  reminded_at INTEGER,
  UNIQUE (guide_id, model_id)
);
CREATE INDEX training_given_model ON training_given (model_id);
CREATE INDEX training_given_org ON training_given (org_id, finished_at, finish_by);

CREATE TABLE training_done (
  given_id TEXT NOT NULL REFERENCES training_given(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES training_lessons(id) ON DELETE CASCADE,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  -- Who pressed the button: the model or their parent or guardian.
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  who TEXT NOT NULL,
  done_at INTEGER NOT NULL,
  -- The best result for the questions, how many there were that time, and how often they tried.
  best INTEGER,
  best_of INTEGER,
  tries INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (given_id, lesson_id)
);
CREATE INDEX training_done_lesson ON training_done (lesson_id);
CREATE INDEX training_done_org ON training_done (org_id);
CREATE INDEX training_done_user ON training_done (user_id);

-- Ticks in a checklist. They keep the item's own words, so one that is reworded starts unticked.
CREATE TABLE training_ticks (
  given_id TEXT NOT NULL REFERENCES training_given(id) ON DELETE CASCADE,
  block_id TEXT NOT NULL REFERENCES training_blocks(id) ON DELETE CASCADE,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  item TEXT NOT NULL,
  PRIMARY KEY (given_id, block_id, item)
);
CREATE INDEX training_ticks_block ON training_ticks (block_id);
CREATE INDEX training_ticks_org ON training_ticks (org_id);

-- Models are added in several places (by hand, a spreadsheet, scouting, an application), so the rule for new ones lives here.
CREATE TRIGGER training_new_model AFTER INSERT ON models WHEN NEW.status <> 'archived'
BEGIN
  INSERT INTO training_given (id, org_id, guide_id, model_id, finish_by, given_at)
    SELECT lower(hex(randomblob(16))), NEW.org_id, g.id, NEW.id, CASE WHEN g.every_days IS NOT NULL THEN date('now', '+' || g.every_days || ' days') END, NEW.created_at
    FROM training_guides g WHERE g.org_id = NEW.org_id AND g.state = 'published' AND g.every_new = 1;
END;
