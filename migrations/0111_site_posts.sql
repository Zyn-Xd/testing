-- News on a workspace's website. A post is seen once it is live and its day has come, without publishing the rest of the site.
CREATE TABLE site_posts (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, slug TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'draft' CHECK (state IN ('draft', 'live')), publish_on TEXT NOT NULL,
  title_en TEXT NOT NULL, title_fr TEXT NOT NULL DEFAULT '', summary_en TEXT NOT NULL DEFAULT '', summary_fr TEXT NOT NULL DEFAULT '', body_en TEXT NOT NULL DEFAULT '', body_fr TEXT NOT NULL DEFAULT '',
  image TEXT REFERENCES site_images(id) ON DELETE SET NULL, revision INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE UNIQUE INDEX site_posts_slug ON site_posts (org_id, slug);
CREATE INDEX site_posts_shown ON site_posts (org_id, state, publish_on);
CREATE INDEX site_posts_image ON site_posts (image);
