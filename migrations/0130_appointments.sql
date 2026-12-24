-- Go-sees, fittings and meetings: things a model goes to that aren't a job or one of the agency's own castings. One row for each model.
CREATE TABLE appointments (
  id TEXT PRIMARY KEY, org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, model_id TEXT NOT NULL REFERENCES models(id) ON DELETE CASCADE, client_id TEXT REFERENCES clients(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('go-see', 'fitting', 'meeting', 'other')), day TEXT NOT NULL, starts TEXT NOT NULL, ends TEXT NOT NULL DEFAULT '', place TEXT NOT NULL DEFAULT '', meet TEXT NOT NULL DEFAULT '',
  for_model TEXT NOT NULL DEFAULT '', result TEXT NOT NULL DEFAULT '' CHECK (result IN ('', 'went', 'missed', 'cancelled')), feedback TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL);
CREATE INDEX appointments_org ON appointments (org_id, day, starts);
CREATE INDEX appointments_model ON appointments (model_id, day);
CREATE INDEX appointments_client ON appointments (client_id) WHERE client_id IS NOT NULL;
