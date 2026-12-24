/** Everything that belongs to a workspace, in an order that reads from people to paperwork. A test checks that no new table is forgotten. */
export const backedUp = [
  "members", "branches", "models", "model_details", "model_measurements", "model_labels", "model_dates", "model_photos", "model_about", "model_credits", "model_checks", "model_accounts", "model_access", "model_offers", "model_updates", "model_searches", "applications", "application_settings", "files", "comments",
  "clients", "client_details", "client_billing", "client_credit", "client_tags", "client_contacts", "client_log", "client_tasks", "client_merges", "client_accounts", "client_asks", "client_apart",
  "jobs", "job_models", "job_replies", "booking_details", "booking_days", "booking_schedule", "booking_travel", "booking_contacts", "booking_items", "booking_options", "booking_history", "deal_memos", "model_consents", "job_hours", "job_hour_rules", "sent_hours", "shoot_marks",
  "appointments", "apartments", "apartment_stays", "scouted", "scouted_log", "creatives", "test_shoots", "test_shoot_models", "test_shoot_creatives",
  "castings", "casting_roles", "casting_people", "casting_scores", "casting_invites", "casting_calls", "casting_notes", "casting_slots", "packages", "package_models", "package_answers",
  "money_settings", "money_numbers", "money_documents", "money_lines", "money_payments", "money_expenses", "model_claims", "money_payouts", "pay_rules", "pay_runs", "pay_run_lines", "money_charges", "mother_agencies", "mother_models", "mother_payouts", "money_rates", "money_repeats",
  "contract_templates", "contract_template_versions", "contract_documents", "contract_signers", "contract_events",
  "sites", "site_pages", "site_versions", "site_images", "site_models", "site_messages", "site_enquiries", "site_moves", "site_posts", "site_visits",
  "training_guides", "training_lessons", "training_blocks", "training_questions", "training_answers", "training_given", "training_done", "training_ticks", "training_plans", "training_goals", "training_notes", "training_levels", "training_feedback",
  "message_templates", "talks", "talk_lines", "team_announcements", "team_notice_off", "team_tasks", "own_reports", "goals", "activity",
] as const;
/** Left out on purpose: private links, which would be keys to the workspace, people's own notices, and photo files, which are too big.
    Models’ bank details too (pay_details): a file on somebody’s laptop is the last place they should be, and nobody would be told it was opened. */
export const notBackedUp = ["pay_details", "booking_shares", "package_links", "money_links", "model_links", "model_invites", "client_invites", "model_calendars", "card_links", "calendar_links", "team_invites", "api_keys", "team_notices", "model_news", "talk_seen", "model_photo_files", "model_offer_files", "site_image_files", "training_picture_files", "site_previews", "file_parts"];
