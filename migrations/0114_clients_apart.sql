-- Pairs of clients that look alike but someone has said are different. The smaller id comes first, so each pair is kept once.
CREATE TABLE client_apart (org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE, one_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE, two_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE, PRIMARY KEY (one_id, two_id), CHECK (one_id < two_id));
CREATE INDEX client_apart_org ON client_apart (org_id);
CREATE INDEX client_apart_two ON client_apart (two_id);
