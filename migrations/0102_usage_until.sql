-- The last day the client may use the pictures, when it's known.
ALTER TABLE booking_details ADD COLUMN usage_until TEXT;
CREATE INDEX booking_details_usage ON booking_details (org_id, usage_until) WHERE usage_until IS NOT NULL;
