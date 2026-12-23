-- How often each page of an agency's website was opened, by day. Nothing about the visitor is kept.
CREATE TABLE site_visits (org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, day TEXT NOT NULL, slug TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (org_id, day, slug));
