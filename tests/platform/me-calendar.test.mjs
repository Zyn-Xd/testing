import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agenda, unanswered } from "../../lib/platform/me/agenda.ts";
import { diaryFile } from "../../lib/platform/me/diary-file.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";
import { account } from "./me-helper.mjs";

const today = todayIn("Europe/London");
const none = { jobs: [], castings: [], appointments: [], tests: [], stays: [], dates: [] };

test("a diary is in order, and only what has no answer is asked about", () => {
  const entries = agenda({
    ...none,
    jobs: [{ id: "2", title: "Coats", status: "confirmed", starts_on: "2027-03-02", ends_on: null, call_time: "07:00", location: "Pier" }, { id: "1", title: "Maybe", status: "option", starts_on: "2027-03-01", ends_on: "2027-03-04", call_time: "", location: "" }],
    castings: [{ id: "c", title: "Shoes", slot_day: "2027-03-02", slot_time: "06:30", slot_place: "" }, { id: "n", title: "No time yet", slot_day: null, slot_time: "", slot_place: "" }],
  });
  assert.deepEqual(entries.map((e) => [e.at, e.kind, e.to]), [["job-1", "option", "2027-03-04"], ["casting-c", "casting", "2027-03-02"], ["job-2", "job", "2027-03-02"]]);
  const reply = { answer: "no", note: "" };
  const asked = unanswered({ memos: [{ id: "m", state: "yes", memo: {} }], jobs: [{ id: "1", status: "option", title: "Maybe", reply }], castings: [{ id: "c", title: "Shoes", reply: null }], consents: [] });
  assert.deepEqual(asked.map((q) => q.at), ["casting-c"]);
});

test("the calendar file has times where there are some, whole days otherwise, and no days off", () => {
  const file = diaryFile([
    { at: "appointment-1", kind: "appointment", title: "Go-see with Acme, Ltd", from: "2027-03-02", to: "2027-03-02", time: "10:15", place: "1 High St" },
    { at: "job-1", kind: "job", title: "Coats", from: "2027-03-30", to: "2027-03-31", time: "07:00", place: "" },
    { at: "date-1", kind: "unavailable", title: "Exam", from: "2027-03-05", to: "2027-03-05", time: "", place: "" },
  ], "Ada");
  for (const line of ["DTSTART:20270302T101500", "DURATION:PT1H", "SUMMARY:Appointment: Go-see with Acme\\, Ltd", "DTSTART;VALUE=DATE:20270330", "DTEND;VALUE=DATE:20270401", "DESCRIPTION:Call time: 07:00"]) assert.ok(file.includes(`${line}\r\n`), line);
  assert.ok(!file.includes("Exam") && file.endsWith("END:VCALENDAR\r\n"));
});

test("a model sees any month, follows it from a phone, and looks back at finished work", async () => {
  const me = await agency();
  const [ada, bea] = [await me.model("Ada"), await me.model("Bea")];
  const soon = addDays(today, 1);
  await me.booking({ title: "Coat shoot", starts_on: soon, location: "Pier 9" }, [ada], "confirmed");
  await me.booking({ title: "Maybe shoot", starts_on: soon, location: "Secret place" }, [ada], "option");
  await me.booking({ title: "Beas shoot", starts_on: soon }, [bea], "confirmed");
  const old = await me.booking({ title: "Old shoot", starts_on: addDays(today, 40) }, [ada], "confirmed");
  sql("UPDATE jobs SET starts_on = '2024-05-06', ends_on = '2024-05-07', status = 'done' WHERE id = ?", old);
  const mine = await account(me, ada);
  const now = await mine.page(`calendar?month=${soon.slice(0, 7)}`);
  assert.ok(now.includes("Coat shoot") && now.includes("Maybe shoot") && !now.includes("Beas shoot") && !now.includes("Secret place"));
  assert.ok((await mine.page("calendar?month=2024-05")).includes("Old shoot"));
  assert.ok((await mine.page("calendar?month=nonsense")).includes("Coat shoot") || soon.slice(0, 7) !== today.slice(0, 7));
  const past = await mine.page("work/past");
  assert.ok(past.includes("Old shoot") && past.includes("1 job and 2 days in 2024") && !past.includes("Coat shoot"));

  const { path } = await mine.send(201, "POST", "calendar", { until: addDays(today, 30) });
  const file = (await expect(200, visitor(), "GET", path));
  assert.ok(file.includes("SUMMARY:Coat shoot") && file.includes("SUMMARY:On hold: Maybe shoot") && !file.includes("Beas") && !file.includes("Secret place"));
  await mine.send(400, "POST", "calendar", { until: addDays(today, 500) });
  await mine.send(404, "DELETE", "calendar/nothing");
  // Closing the account closes the calendar too.
  const [{ user_id }] = sql("SELECT user_id FROM model_accounts WHERE model_id = ?", ada);
  await me.send(200, "DELETE", `models/${ada}/accounts/${user_id}`);
  await expect(404, visitor(), "GET", path);
});
