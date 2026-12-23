import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { habitOf, keptShare } from "../../lib/platform/habits.ts";
import { sql } from "./clients-db.mjs";
import { moneyWorkspace } from "./money-seed.mjs";
import { addPerson } from "./team-steps.mjs";

const today = todayIn("Europe/London");
const ago = (days) => addDays(today, -days);

test("a client's habit compares them with themselves", () => {
  const habit = (...days) => habitOf(days.map(ago), today)?.habit;
  assert.equal(habit(), undefined);
  assert.equal(habitOf([addDays(today, 3)], today), null, "only bookings that have started count");
  assert.equal(habit(20), "new");
  assert.equal(habit(400), "lost");
  assert.equal(habit(800, 600, 400, 200), "regular");
  assert.equal(habit(500, 440, 380, 320, 260), "quiet");
  assert.equal(habit(40, 39, 38), "new", "three days in a row isn't a two-day habit");
  assert.equal(habitOf([400, 300, 200].map(ago), today).gap, 100);
});

test("the share of clients kept counts those who booked the year before", () => {
  const habits = [[500, 100], [500], [100], [900]].map((days) => habitOf(days.map(ago), today));
  assert.deepEqual(keptShare(habits), { before: 2, kept: 1 });
  assert.equal(keptShare([habits[2]]), null);
});

test("the reports add up a workspace's own work", async () => {
  const [me, other] = [await moneyWorkspace(), await moneyWorkspace()];
  const job = (status, starts, ends = starts, fee = 10_000) => {
    const id = crypto.randomUUID();
    sql("INSERT INTO jobs (id, org_id, client_id, title, status, starts_on, ends_on, created_at, updated_at) VALUES (?, ?, ?, 'Job', ?, ?, ?, 0, 0)", id, me.ids.org, me.ids.client, status, starts, ends);
    sql("INSERT INTO job_models (job_id, model_id, org_id, fee) VALUES (?, ?, ?, ?)", id, me.ids.model, me.ids.org, fee);
  };
  sql("UPDATE jobs SET status = 'enquiry' WHERE id = ?", me.ids.job);
  job("done", ago(10), ago(8));
  job("done", ago(366), ago(363));
  job("cancelled", ago(5));
  job("confirmed", today, today, 20_000);
  job("option", today, today, 5_000);
  sql("INSERT INTO model_dates (id, org_id, model_id, kind, starts_on, ends_on, note) VALUES (?, ?, ?, 'unavailable', ?, ?, '')", crypto.randomUUID(), me.ids.org, me.ids.model, ago(30), ago(26));
  const read = async (sheet, from = me) => (await from.call("GET", from.api(`reports/${sheet}`))).data.replace(/^\ufeff/, "").trim().split("\r\n").slice(1).map((line) => line.split(","));
  assert.deepEqual((await read("ahead"))[0], [today.slice(0, 7), "1", "200", "1", "50", "0", "0"]);
  const [client] = await read("habits");
  assert.deepEqual([client[0], client[2], client[3], client[5], client[6], client[7]], ["Test client", ago(366), today, "2", "1", "300"]);
  const [model] = await read("results");
  assert.deepEqual(model, ["Test model", "3", "6", "400", "0", "0", "5", today, ""]);
  assert.deepEqual((await read("results", other))[0].slice(1, 4), ["0", "0", "0"], "another workspace sees none of it");

  for (const page of ["ahead", "clients", "clients?show=regular", "models"]) {
    const answer = await me.call("GET", me.page(`reports/${page}`));
    assert.equal(answer.status, 200, page);
  }
  assert.ok((await me.call("GET", me.page("reports/ahead"))).data.includes("One enquiry has"), "undated enquiries are mentioned");
  const booker = await addPerson(me, "booker");
  assert.equal((await booker.call("GET", me.page("reports/clients"))).status, 404);
  assert.equal((await booker.call("GET", me.api("reports/habits"))).status, 403);
});
