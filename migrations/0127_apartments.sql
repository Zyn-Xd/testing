-- Places the agency lends or rents to models, and who sleeps there when.
CREATE TABLE apartments (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, name TEXT NOT NULL, address TEXT NOT NULL DEFAULT '', beds INTEGER NOT NULL CHECK (beds BETWEEN 1 AND 50),
  night_price INTEGER NOT NULL DEFAULT 0 CHECK (night_price >= 0), arriving TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL);
CREATE INDEX apartments_org ON apartments (org_id, name);
-- `until` is the morning they leave, so that night isn't theirs. The price is fixed when the stay is made. `told_on` is the day the model was told it.
CREATE TABLE apartment_stays (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, apartment_id TEXT NOT NULL REFERENCES apartments(id) ON DELETE CASCADE, model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  from_on TEXT NOT NULL, until TEXT NOT NULL, night_price INTEGER NOT NULL CHECK (night_price >= 0), told_on TEXT, charge_id TEXT REFERENCES money_charges(id) ON DELETE SET NULL, created_at INTEGER NOT NULL, CHECK (until > from_on));
CREATE INDEX apartment_stays_place ON apartment_stays (apartment_id, from_on);
CREATE INDEX apartment_stays_model ON apartment_stays (model_id);
CREATE INDEX apartment_stays_org ON apartment_stays (org_id, from_on);
CREATE INDEX apartment_stays_charge ON apartment_stays (charge_id) WHERE charge_id IS NOT NULL;

-- A place is fullest on a night when someone arrives, so only those nights need counting.
CREATE TRIGGER apartment_stay_new BEFORE INSERT ON apartment_stays
BEGIN
  SELECT RAISE(ABORT, 'stay:twice') WHERE EXISTS (SELECT 1 FROM apartment_stays s WHERE s.model_id = NEW.model_id AND s.from_on < NEW.until AND s.until > NEW.from_on);
  SELECT RAISE(ABORT, 'stay:full') WHERE EXISTS (
    SELECT 1 FROM (SELECT NEW.from_on AS night UNION SELECT s.from_on FROM apartment_stays s WHERE s.apartment_id = NEW.apartment_id AND s.from_on > NEW.from_on AND s.from_on < NEW.until) n
    WHERE (SELECT count(*) FROM apartment_stays s WHERE s.apartment_id = NEW.apartment_id AND s.from_on <= n.night AND s.until > n.night) >= (SELECT beds FROM apartments WHERE id = NEW.apartment_id));
END;
CREATE TRIGGER apartment_stay_moved BEFORE UPDATE OF from_on, until ON apartment_stays
BEGIN
  SELECT RAISE(ABORT, 'stay:twice') WHERE EXISTS (SELECT 1 FROM apartment_stays s WHERE s.id <> NEW.id AND s.model_id = NEW.model_id AND s.from_on < NEW.until AND s.until > NEW.from_on);
  SELECT RAISE(ABORT, 'stay:full') WHERE EXISTS (
    SELECT 1 FROM (SELECT NEW.from_on AS night UNION SELECT s.from_on FROM apartment_stays s WHERE s.id <> NEW.id AND s.apartment_id = NEW.apartment_id AND s.from_on > NEW.from_on AND s.from_on < NEW.until) n
    WHERE (SELECT count(*) FROM apartment_stays s WHERE s.id <> NEW.id AND s.apartment_id = NEW.apartment_id AND s.from_on <= n.night AND s.until > n.night) >= (SELECT beds FROM apartments WHERE id = NEW.apartment_id));
END;
CREATE TRIGGER apartment_beds BEFORE UPDATE OF beds ON apartments WHEN NEW.beds < OLD.beds
BEGIN
  SELECT RAISE(ABORT, 'stay:beds') WHERE EXISTS (SELECT 1 FROM apartment_stays n WHERE n.apartment_id = NEW.id AND n.until > date('now')
    AND (SELECT count(*) FROM apartment_stays s WHERE s.apartment_id = NEW.id AND s.from_on <= n.from_on AND s.until > n.from_on) > NEW.beds);
END;
