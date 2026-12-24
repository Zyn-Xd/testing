-- Files a model can open in their own account: ones the agency shares, and ones they sent themselves.
ALTER TABLE files ADD COLUMN shared INTEGER NOT NULL DEFAULT 0 CHECK (shared IN (0, 1));
ALTER TABLE files ADD COLUMN by_model INTEGER NOT NULL DEFAULT 0 CHECK (by_model IN (0, 1));
-- The address the agency invited. People can change their account's address, so only this one says which contracts were theirs to sign.
ALTER TABLE model_accounts ADD COLUMN invited_as TEXT NOT NULL DEFAULT '';
