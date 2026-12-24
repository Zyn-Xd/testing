import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { account } from "./me-helper.mjs";

const day = (by = 0) => addDays(todayIn("Europe/London"), by);

test("a booking that is over says what is still missing, to the people who can see it", async () => {
  const me = await agency();
  const [ada, bea, client] = [await me.model("Ada"), await me.model("Bea"), await me.client("Acme")];
  const id = await me.booking({ title: "Coats", client_id: client, starts_on: day(-3), ends_on: day(-2) }, [ada, bea], "confirmed");
  const page = (call = me.call, at = id) => expect(200, call, "GET", me.page(`bookings/${at}`));
  const [booker, viewer] = [await me.person("booker"), await me.person("viewer")];
  const hours = (model, on) => me.send(201, "POST", `bookings/${id}/hours`, { model, day: on, starts: "09:00", ends: "17:00", break_minutes: 0, note: "" });
  await hours(ada, day(-3));
  const first = await page();
  for (const text of ["Wrapping up", "It’s still confirmed.", "No hours noted for Ada (1 of 2 days), Bea (0 of 2 days).", "no fees to make one from", "No last day of use", "No files yet"]) assert.ok(first.includes(text), text);
  await me.send(200, "PUT", `bookings/${id}/models/${ada}`, { fee: 80_000 });
  assert.ok((await page()).includes("It has fees and no invoice yet."));
  const theirs = await page(booker);
  assert.ok(theirs.includes("No files yet") && !theirs.includes("It has fees") && !theirs.includes("to make one from"));
  const looks = await page(viewer);
  assert.ok(looks.includes("No hours noted") && !looks.includes("No files yet") && !looks.includes("No last day of use"));

  const mine = await account(me, ada);
  await mine.send(201, "POST", "hours", { job: id, day: day(-2), starts: "09:00", ends: "17:00", break_minutes: 0, note: "" });
  assert.ok((await page()).includes("A model sent hours for a day, and nobody has answered."));
  await hours(ada, day(-2)); await hours(bea, day(-3)); await hours(bea, day(-2));
  sql("DELETE FROM sent_hours WHERE job_id = ?", id);
  sql("INSERT INTO booking_details (job_id, org_id, usage_until) SELECT id, org_id, ? FROM jobs WHERE id = ? ON CONFLICT (job_id) DO UPDATE SET usage_until = excluded.usage_until", day(200), id);
  sql("INSERT INTO files (id, org_id, job_id, name, kind, type, size, money, created_at) SELECT ?, org_id, id, 'Release.pdf', 'Other', 'application/pdf', 1, 1, 1 FROM jobs WHERE id = ?", randomUUID(), id);
  assert.ok((await page(booker)).includes("No files yet"), "a file about money isn't theirs to know of");

  // Overtime on its own doesn't bill the job.
  const doc = (state) => { const at = randomUUID(); sql("INSERT INTO money_documents (id, org_id, kind, currency, client_id, job_id, bill_name, state, created_at, updated_at) SELECT ?, org_id, 'invoice', 'GBP', client_id, id, 'Acme', ?, 1, 1 FROM jobs WHERE id = ?", at, state, id); return at; };
  sql("INSERT INTO job_hour_rules (job_id, org_id, invoice_id) SELECT id, org_id, ? FROM jobs WHERE id = ?", doc("draft"), id);
  assert.ok((await page()).includes("It has fees and no invoice yet."));
  doc("draft");
  await me.send(200, "POST", `bookings/${id}/status`, { from: "confirmed", to: "done" });
  assert.ok((await page()).includes("Nothing is missing here."));

  const last = await me.booking({ title: "Today", starts_on: day(-1), ends_on: day() }, [ada], "confirmed").catch(() => null);
  const ahead = last ?? (await me.booking({ title: "Ahead", starts_on: day(4) }, [ada], "confirmed"));
  assert.ok(!(await page(me.call, ahead)).includes("Wrapping up"), "not before the last day has passed");
});
