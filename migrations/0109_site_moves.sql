-- Addresses a website's pages used to have, so links people saved keep working. The page itself is found by its id.
CREATE TABLE site_moves (org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, slug TEXT NOT NULL, page_id TEXT NOT NULL, moved_at INTEGER NOT NULL, PRIMARY KEY (org_id, slug));
