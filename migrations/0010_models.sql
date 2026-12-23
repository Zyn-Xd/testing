-- What the models module keeps beside the shared models table. A model added elsewhere may have no row here yet.
CREATE TABLE model_photos (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE, book TEXT NOT NULL CHECK (book IN ('portfolio', 'digitals')), position INTEGER NOT NULL, created_at INTEGER NOT NULL);
CREATE INDEX model_photos_model ON model_photos (model_id, book, position);
CREATE INDEX model_photos_org ON model_photos (org_id);
-- The pictures themselves, apart from the list so that reading the list stays quick. Each size has its own row because D1 rows stop at 2 MB.
CREATE TABLE model_photo_files (photo_id TEXT NOT NULL REFERENCES model_photos(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, size TEXT NOT NULL CHECK (size IN ('big', 'small')), type TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY (photo_id, size));
CREATE INDEX model_photo_files_org ON model_photo_files (org_id);

CREATE TABLE model_details (model_id TEXT PRIMARY KEY REFERENCES models(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, phone TEXT NOT NULL DEFAULT '', pronouns TEXT NOT NULL DEFAULT '', born_on TEXT, city TEXT NOT NULL DEFAULT '', languages TEXT NOT NULL DEFAULT '', notes TEXT NOT NULL DEFAULT '', cover_id TEXT REFERENCES model_photos(id) ON DELETE SET NULL);
CREATE INDEX model_details_org ON model_details (org_id);
CREATE INDEX model_details_cover ON model_details (cover_id);

-- One full set of measurements per day. The newest day is the current set. Lengths are in cm, shoes are EU sizes.
CREATE TABLE model_measurements (model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, taken_on TEXT NOT NULL, height REAL, chest REAL, waist REAL, hips REAL, inseam REAL, shoe REAL, hair TEXT NOT NULL DEFAULT '', eyes TEXT NOT NULL DEFAULT '', PRIMARY KEY (model_id, taken_on));
CREATE INDEX model_measurements_org ON model_measurements (org_id);

CREATE TABLE model_labels (model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK (kind IN ('tag', 'skill')), label TEXT NOT NULL COLLATE NOCASE, PRIMARY KEY (model_id, kind, label));
CREATE INDEX model_labels_org ON model_labels (org_id, kind, label);

-- note is the reason for 'unavailable' and the place for 'travel'. Only 'unavailable' stops a model being free.
CREATE TABLE model_dates (id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE, kind TEXT NOT NULL CHECK (kind IN ('unavailable', 'travel')), starts_on TEXT NOT NULL, ends_on TEXT NOT NULL, note TEXT NOT NULL, CHECK (ends_on >= starts_on));
CREATE INDEX model_dates_model ON model_dates (model_id, ends_on);
CREATE INDEX model_dates_org ON model_dates (org_id);
