-- What someone is typing in the website builder, so the preview beside it can draw it before it is saved. Nobody else sees it, and it is cleared after a day.
CREATE TABLE site_previews (
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  about TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (org_id, user_id, about)
);
CREATE INDEX site_previews_user ON site_previews (user_id);
