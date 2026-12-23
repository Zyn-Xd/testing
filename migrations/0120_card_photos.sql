-- The photos someone picked for the comp card. Without any, the card uses the first ones.
ALTER TABLE model_photos ADD COLUMN on_card INTEGER NOT NULL DEFAULT 0;
