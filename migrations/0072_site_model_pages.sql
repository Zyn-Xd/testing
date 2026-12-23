-- 1 when staff gave this model their own page, which makes all their portfolio photos public. Nobody has one until it is chosen.
ALTER TABLE site_models ADD COLUMN page INTEGER NOT NULL DEFAULT 0 CHECK (page IN (0, 1));
