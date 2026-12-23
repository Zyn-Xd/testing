-- The board a model is listed under on the website, such as Women or New faces. Visitors see it, so it is kept apart from the team's private tags.
ALTER TABLE site_models ADD COLUMN board TEXT NOT NULL DEFAULT '';
