-- People who ask to join from an agency's website. The form is off until a manager opens it.
CREATE TABLE application_settings (org_id TEXT PRIMARY KEY REFERENCES orgs(id) ON DELETE CASCADE, open INTEGER NOT NULL DEFAULT 0 CHECK (open IN (0, 1)), youngest INTEGER NOT NULL DEFAULT 16 CHECK (youngest BETWEEN 14 AND 30), intro_en TEXT NOT NULL DEFAULT '', intro_fr TEXT NOT NULL DEFAULT '');
CREATE TABLE applications (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '', born_on TEXT NOT NULL, height REAL, link TEXT NOT NULL DEFAULT '', message TEXT NOT NULL DEFAULT '',
  guardian_name TEXT NOT NULL DEFAULT '', guardian_email TEXT NOT NULL DEFAULT '', lang TEXT NOT NULL CHECK (lang IN ('en', 'fr')),
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'accepted', 'declined')), model_id TEXT REFERENCES models(id) ON DELETE SET NULL, created_at INTEGER NOT NULL);
CREATE INDEX applications_org ON applications (org_id, status, created_at);
CREATE INDEX applications_model ON applications (model_id);
