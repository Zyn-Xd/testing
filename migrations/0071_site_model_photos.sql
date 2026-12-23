-- What visitors see of each model. Anyone already chosen was chosen when sites showed only names, so they stay that way.
ALTER TABLE site_models ADD COLUMN shows TEXT NOT NULL DEFAULT 'name' CHECK (shows IN ('name', 'photo', 'sizes'));
