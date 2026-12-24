-- What clients ask for from their own accounts: a new booking, or a yes or no to dates being held for them.
CREATE TABLE client_asks (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  asked_by TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('booking', 'confirm', 'release')),
  job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  package_id TEXT REFERENCES packages(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  starts_on TEXT,
  ends_on TEXT,
  place TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  budget TEXT NOT NULL DEFAULT '',
  state TEXT NOT NULL DEFAULT 'waiting' CHECK (state IN ('waiting', 'agreed', 'refused', 'closed')),
  reply TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  answered_at INTEGER
);
CREATE INDEX client_asks_org ON client_asks (org_id, state, created_at);
CREATE INDEX client_asks_client ON client_asks (client_id, created_at);
CREATE INDEX client_asks_user ON client_asks (user_id);
CREATE INDEX client_asks_job ON client_asks (job_id);
CREATE INDEX client_asks_package ON client_asks (package_id);
-- One question at a time about the same held dates.
CREATE UNIQUE INDEX client_asks_one ON client_asks (job_id) WHERE state = 'waiting' AND kind <> 'booking';

-- Whoever moves the booking on, and wherever they do it, the question about it is settled.
CREATE TRIGGER client_asks_settle AFTER UPDATE OF status ON jobs WHEN OLD.status = 'option' AND NEW.status <> 'option'
BEGIN
  UPDATE client_asks SET answered_at = unixepoch() * 1000, state = CASE
    WHEN kind = 'confirm' AND NEW.status IN ('confirmed', 'done') THEN 'agreed'
    WHEN kind = 'release' AND NEW.status = 'cancelled' THEN 'agreed' ELSE 'closed' END
  WHERE job_id = NEW.id AND kind <> 'booking' AND state = 'waiting';
END;
-- A deleted booking takes the question about it along.
CREATE TRIGGER client_asks_gone BEFORE DELETE ON jobs
BEGIN
  DELETE FROM client_asks WHERE job_id = OLD.id AND kind <> 'booking' AND state = 'waiting';
END;
