-- What a model's own page on the agency's website says about them. It only shows while staff have given them that page.
CREATE TABLE model_about (model_id TEXT PRIMARY KEY REFERENCES models(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, bio_en TEXT NOT NULL DEFAULT '', bio_fr TEXT NOT NULL DEFAULT '', instagram TEXT NOT NULL DEFAULT '');
CREATE TABLE model_credits (
  model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, position INTEGER NOT NULL,
  year INTEGER NOT NULL CHECK (year BETWEEN 1950 AND 2100), title TEXT NOT NULL, client TEXT NOT NULL DEFAULT '', PRIMARY KEY (model_id, position));
