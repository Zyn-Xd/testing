-- What each person in the team thinks of someone put forward, from 1 to 5. One score each, and only the team sees them.
CREATE TABLE casting_scores (
  person_id TEXT NOT NULL REFERENCES casting_people(id) ON DELETE CASCADE, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5), updated_at INTEGER NOT NULL, PRIMARY KEY (person_id, user_id));
CREATE INDEX casting_scores_org ON casting_scores (org_id);
