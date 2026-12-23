import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "./clients-db.mjs";

/** The tables a statement reads from end to end instead of through an index. */
const scans = (text) => sql(`EXPLAIN QUERY PLAN ${text}`).map((step) => step.detail).filter((detail) => detail.startsWith("SCAN") || detail.includes("INTEGER PRIMARY KEY"));

test("what grows with every booking is never read from end to end", () => {
  const byRecord = { model_id: ["job_models", "booking_options", "site_models", "money_lines", "casting_people", "model_photos", "model_dates"], client_id: ["jobs", "client_log", "client_tasks", "client_contacts", "castings", "money_documents"] };
  for (const [column, tables] of Object.entries(byRecord)) for (const table of tables) assert.deepEqual(scans(`SELECT 1 FROM ${table} WHERE ${column} = 'x'`), [], `${table}.${column}`);
  for (const table of ["models", "jobs", "job_models", "activity", "booking_history", "booking_schedule", "booking_contacts", "casting_roles", "casting_people", "package_models", "money_documents", "money_lines", "files"]) {
    assert.deepEqual(scans(`SELECT rowid, * FROM ${table} WHERE org_id = 'x' AND rowid > 5 ORDER BY rowid LIMIT 1000`), [], table);
  }
});
