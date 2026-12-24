-- Guides an agency writes for its models: ordered lessons, each made of blocks, with questions at the end if wanted. All text is plain text.
CREATE TABLE training_guides (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  -- Models only see a published guide.
  state TEXT NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'published', 'archived')),
  -- 1 gives it to every model added from now on, with this many days to finish it, or none.
  every_new INTEGER NOT NULL DEFAULT 0 CHECK (every_new IN (0, 1)),
  every_days INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX training_guides_org ON training_guides (org_id, state);

CREATE TABLE training_lessons (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  guide_id TEXT NOT NULL REFERENCES training_guides(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  position INTEGER NOT NULL,
  -- When its words, pictures or questions last changed. Moving things around doesn't count.
  changed_at INTEGER NOT NULL
);
CREATE INDEX training_lessons_guide ON training_lessons (guide_id, position);
CREATE INDEX training_lessons_org ON training_lessons (org_id);

-- Lists and checklists keep one item on each line of body. A picture keeps its description there, and a link its name.
CREATE TABLE training_blocks (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES training_lessons(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('heading', 'words', 'list', 'tip', 'picture', 'link', 'checklist')),
  body TEXT NOT NULL,
  url TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL
);
CREATE INDEX training_blocks_lesson ON training_blocks (lesson_id, position);
CREATE INDEX training_blocks_org ON training_blocks (org_id, kind);

-- Apart from the blocks, so reading a lesson stays quick.
CREATE TABLE training_picture_files (
  block_id TEXT PRIMARY KEY REFERENCES training_blocks(id) ON DELETE CASCADE,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  body TEXT NOT NULL
);
CREATE INDEX training_picture_files_org ON training_picture_files (org_id);

CREATE TABLE training_questions (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES training_lessons(id) ON DELETE CASCADE,
  ask TEXT NOT NULL,
  -- 1 means every right answer has to be ticked.
  several INTEGER NOT NULL DEFAULT 0 CHECK (several IN (0, 1)),
  why TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL
);
CREATE INDEX training_questions_lesson ON training_questions (lesson_id, position);
CREATE INDEX training_questions_org ON training_questions (org_id);

CREATE TABLE training_answers (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES training_questions(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  is_right INTEGER NOT NULL CHECK (is_right IN (0, 1)),
  why TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL
);
CREATE INDEX training_answers_question ON training_answers (question_id, position);
CREATE INDEX training_answers_org ON training_answers (org_id);
