-- Castings. Someone is put forward for a role, moves through the stages, and may be given a time to come in.
CREATE TABLE castings (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, client_id TEXT REFERENCES clients(id) ON DELETE SET NULL, title TEXT NOT NULL, brief TEXT NOT NULL DEFAULT '', location TEXT NOT NULL DEFAULT '', shoot_from TEXT, shoot_to TEXT, deadline TEXT, status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'open', 'closed')), job_id TEXT UNIQUE REFERENCES jobs(id) ON DELETE SET NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE INDEX castings_org ON castings (org_id, created_at);
CREATE INDEX castings_client ON castings (client_id);
CREATE TABLE casting_roles (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, casting_id TEXT NOT NULL REFERENCES castings(id) ON DELETE CASCADE, name TEXT NOT NULL, wanted INTEGER NOT NULL CHECK (wanted BETWEEN 1 AND 100), needs TEXT NOT NULL DEFAULT '', position INTEGER NOT NULL);
CREATE INDEX casting_roles_casting ON casting_roles (casting_id, position);
-- role_id has no ON DELETE, so a role with people in it can't be taken away from under them.
CREATE TABLE casting_people (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, casting_id TEXT NOT NULL REFERENCES castings(id) ON DELETE CASCADE, role_id TEXT NOT NULL REFERENCES casting_roles(id), model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE, stage TEXT NOT NULL DEFAULT 'suggested' CHECK (stage IN ('suggested', 'sent', 'shortlisted', 'callback', 'chosen', 'passed')), created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, UNIQUE (role_id, model_id));
CREATE INDEX casting_people_casting ON casting_people (casting_id);
CREATE INDEX casting_people_model ON casting_people (model_id);
CREATE TABLE casting_notes (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, casting_id TEXT NOT NULL REFERENCES castings(id) ON DELETE CASCADE, person_id TEXT REFERENCES casting_people(id) ON DELETE CASCADE, user_id TEXT REFERENCES users(id) ON DELETE SET NULL, body TEXT NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX casting_notes_casting ON casting_notes (casting_id, created_at);
CREATE INDEX casting_notes_person ON casting_notes (person_id);
-- starts and ends are minutes after midnight, on the workspace's own clock.
CREATE TABLE casting_slots (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, casting_id TEXT NOT NULL REFERENCES castings(id) ON DELETE CASCADE, person_id TEXT REFERENCES casting_people(id) ON DELETE SET NULL, day TEXT NOT NULL, starts INTEGER NOT NULL CHECK (starts >= 0), ends INTEGER NOT NULL CHECK (ends > starts AND ends <= 1440), place TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL);
CREATE INDEX casting_slots_casting ON casting_slots (casting_id, day, starts);
CREATE INDEX casting_slots_day ON casting_slots (org_id, day);
CREATE INDEX casting_slots_person ON casting_slots (person_id);

CREATE TRIGGER casting_slots_apart BEFORE INSERT ON casting_slots
BEGIN
  SELECT RAISE(ABORT, 'casting_times_overlap') WHERE EXISTS (SELECT 1 FROM casting_slots s WHERE s.casting_id = NEW.casting_id AND s.day = NEW.day AND s.starts < NEW.ends AND s.ends > NEW.starts);
END;
-- One model can't be in two places at once, even for two different castings.
CREATE TRIGGER casting_slots_free BEFORE UPDATE OF person_id ON casting_slots WHEN NEW.person_id IS NOT NULL
BEGIN
  SELECT RAISE(ABORT, 'casting_model_busy') WHERE EXISTS (SELECT 1 FROM casting_slots s JOIN casting_people p ON p.id = s.person_id WHERE s.org_id = NEW.org_id AND s.id <> NEW.id AND s.day = NEW.day AND s.starts < NEW.ends AND s.ends > NEW.starts AND p.model_id = (SELECT model_id FROM casting_people WHERE id = NEW.person_id));
END;
CREATE TRIGGER casting_roles_wanted BEFORE UPDATE OF wanted ON casting_roles
BEGIN
  SELECT RAISE(ABORT, 'casting_role_too_small') WHERE NEW.wanted < (SELECT count(*) FROM casting_people WHERE role_id = NEW.id AND stage = 'chosen');
END;

-- Packages: models picked for a client to look through. Answers belong to a link, so two people's answers stay apart.
CREATE TABLE packages (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, client_id TEXT REFERENCES clients(id) ON DELETE SET NULL, casting_id TEXT REFERENCES castings(id) ON DELETE SET NULL, title TEXT NOT NULL, intro TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE INDEX packages_org ON packages (org_id, created_at);
CREATE INDEX packages_casting ON packages (casting_id);
CREATE INDEX packages_client ON packages (client_id);
CREATE TABLE package_models (package_id TEXT NOT NULL REFERENCES packages(id) ON DELETE CASCADE, model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, position INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', PRIMARY KEY (package_id, model_id));
CREATE INDEX package_models_model ON package_models (model_id);
CREATE TABLE package_links (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, package_id TEXT NOT NULL REFERENCES packages(id) ON DELETE CASCADE, name TEXT NOT NULL, hash TEXT NOT NULL UNIQUE, opens INTEGER NOT NULL DEFAULT 0, expires_at INTEGER NOT NULL, cancelled_at INTEGER, created_at INTEGER NOT NULL);
CREATE INDEX package_links_package ON package_links (package_id, created_at);
CREATE TABLE package_answers (link_id TEXT NOT NULL REFERENCES package_links(id) ON DELETE CASCADE, package_id TEXT NOT NULL, model_id TEXT NOT NULL, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, answer TEXT CHECK (answer IN ('yes', 'maybe', 'no')), comment TEXT NOT NULL DEFAULT '', updated_at INTEGER NOT NULL, PRIMARY KEY (link_id, model_id), FOREIGN KEY (package_id, model_id) REFERENCES package_models(package_id, model_id) ON DELETE CASCADE);
CREATE INDEX package_answers_package ON package_answers (package_id, model_id);
