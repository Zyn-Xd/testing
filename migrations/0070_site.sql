-- Each workspace's own public website. The draft lives in sites and site_pages. Publishing copies all of it into one site_versions row.
CREATE TABLE sites (
  org_id TEXT PRIMARY KEY REFERENCES orgs(id) ON DELETE CASCADE,
  settings TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  live_version TEXT REFERENCES site_versions(id) ON DELETE SET NULL,
  live_revision INTEGER,
  updated_at INTEGER NOT NULL
);
CREATE TABLE site_pages (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES sites(org_id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('home', 'about', 'roster', 'contact', 'custom')),
  slug TEXT NOT NULL,
  position INTEGER NOT NULL,
  data TEXT NOT NULL,
  revision INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX site_pages_slug ON site_pages (org_id, slug);
CREATE UNIQUE INDEX site_pages_home ON site_pages (org_id) WHERE kind = 'home';
-- One draft revision can be published once, so two people pressing Publish together make one version.
CREATE TABLE site_versions (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  from_revision INTEGER NOT NULL,
  doc TEXT NOT NULL,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL
);
CREATE UNIQUE INDEX site_versions_number ON site_versions (org_id, number);
CREATE UNIQUE INDEX site_versions_revision ON site_versions (org_id, from_revision);

CREATE TABLE site_images (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  alt_en TEXT NOT NULL,
  alt_fr TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL,
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  small_width INTEGER NOT NULL,
  small_type TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX site_images_org ON site_images (org_id, created_at);
-- Apart from the details, so listing photos never reads the files, and each file fits in one row.
CREATE TABLE site_image_files (
  image_id TEXT NOT NULL REFERENCES site_images(id) ON DELETE CASCADE,
  size TEXT NOT NULL CHECK (size IN ('big', 'small')),
  body TEXT NOT NULL,
  PRIMARY KEY (image_id, size)
);

-- The only models a site may show. Taking one out hides it straight away, whatever version is live.
CREATE TABLE site_models (
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  added_at INTEGER NOT NULL,
  PRIMARY KEY (org_id, model_id)
);

CREATE TABLE site_messages (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  day TEXT,
  message TEXT NOT NULL,
  lang TEXT NOT NULL CHECK (lang IN ('en', 'fr')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'done')),
  created_at INTEGER NOT NULL
);
CREATE INDEX site_messages_org ON site_messages (org_id, status, created_at);
-- The primary key is what makes a message become an enquiry only once.
CREATE TABLE site_enquiries (
  message_id TEXT PRIMARY KEY REFERENCES site_messages(id) ON DELETE CASCADE,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  client_id TEXT REFERENCES clients(id) ON DELETE SET NULL,
  job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL
);
