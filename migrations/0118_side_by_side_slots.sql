-- Appointments in one casting may now run at the same time in different places, such as two rooms. In the same place they still can't overlap.
DROP TRIGGER casting_slots_apart;
CREATE TRIGGER casting_slots_apart BEFORE INSERT ON casting_slots
BEGIN
  SELECT RAISE(ABORT, 'casting_times_overlap') WHERE EXISTS (SELECT 1 FROM casting_slots s WHERE s.casting_id = NEW.casting_id AND s.day = NEW.day AND s.starts < NEW.ends AND s.ends > NEW.starts AND lower(trim(s.place)) = lower(trim(NEW.place)));
END;
