-- Erasing a model or a client makes the database look for everything that points at it, and a backup reads each table by workspace.
-- Without these it reads whole tables that grow with every booking, for every workspace at once.
CREATE INDEX jobs_client_only ON jobs (client_id) WHERE client_id IS NOT NULL;
CREATE INDEX job_models_model_only ON job_models (model_id);
CREATE INDEX booking_options_model_only ON booking_options (model_id);
CREATE INDEX site_models_model_only ON site_models (model_id);
CREATE INDEX money_lines_model_only ON money_lines (model_id) WHERE model_id IS NOT NULL;
CREATE INDEX client_log_client_only ON client_log (client_id);
CREATE INDEX client_tasks_client_only ON client_tasks (client_id);
CREATE INDEX booking_history_org ON booking_history (org_id);
CREATE INDEX booking_schedule_org ON booking_schedule (org_id);
CREATE INDEX booking_contacts_org ON booking_contacts (org_id);
CREATE INDEX casting_roles_org ON casting_roles (org_id);
CREATE INDEX casting_people_org ON casting_people (org_id);
CREATE INDEX package_models_org ON package_models (org_id);
CREATE INDEX client_contacts_client_only ON client_contacts (client_id);
CREATE INDEX money_lines_org ON money_lines (org_id);
