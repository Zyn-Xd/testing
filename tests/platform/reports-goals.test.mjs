import assert from "node:assert/strict";
import { test } from "node:test";
import { todayIn } from "../../lib/platform/bookings/days.ts";
import { paceOf, spanOf, yearBefore } from "../../lib/platform/reports/pace.ts";
import { sql } from "./clients-db.mjs";
import { moneyWorkspace } from "./money-seed.mjs";
import { addPerson } from "./team-steps.mjs";

const daily = (...days) => new Map(days);
const today = todayIn("Europe/London");
const year = Number(today.slice(0, 4));

test("the pace carries on what came in so far, and says when it can't", () => {
  // 100 days into a year of 365.
  const steady = daily(["2026-01-10", 10], ["2026-04-10", 10], ["2025-02-01", 7], ["2025-12-01", 9]);
  const found = paceOf(steady, "2026", 80, "2026-04-10");
  assert.deepEqual([found.day, found.days, found.soFar, found.expected, found.by, found.state], [100, 365, 20, 73, "days", "behind"]);
  assert.deepEqual([found.lastThen, found.lastAll], [7, 16]);
  assert.equal(paceOf(steady, "2026", 73, "2026-04-10").state, "on");
  assert.equal(paceOf(steady, "2026", 20, "2026-04-10").state, "reached");
  assert.equal(paceOf(steady, "2026", 80, "2026-01-12").state, "early", "two bookings in twelve days don't make a forecast");
  assert.equal(paceOf(steady, "2026", 80, "2025-12-31").state, "waiting");
  assert.equal(paceOf(steady, "2026", 80, "2027-01-01").state, "missed");
  assert.equal(paceOf(steady, "2026", 80, "2027-01-01").expected, null, "a year that is over needs no guess");
});

test("work already booked for later counts when it is more than the pace", () => {
  const booked = daily(["2026-05-03", 2], ["2026-05-28", 6]);
  const found = paceOf(booked, "2026-05", 8, "2026-05-10");
  assert.deepEqual([found.soFar, found.ahead, found.expected, found.by, found.state], [2, 6, 8, "booked", "on"]);
  assert.equal(paceOf(booked, "2026-05", 8, "2026-05-02").state, "on", "enough is booked, however early it is");
  assert.equal(paceOf(booked, "2026-05", 9, "2026-05-02").state, "early");
  assert.equal(paceOf(daily(["2026-05-03", -500]), "2026-05", 100, "2026-05-20").expected, 0, "credit notes don't carry on for ever");
});

test("months, leap days and years line up", () => {
  assert.deepEqual(spanOf("2028-02"), { from: "2028-02-01", to: "2028-02-29" });
  assert.deepEqual(spanOf("2026-12"), { from: "2026-12-01", to: "2026-12-31" });
  assert.equal(yearBefore("2028-02-29"), "2027-02-28");
});

test("goals are set by managers and amounts are only for people who see money", async () => {
  const [me, other] = [await moneyWorkspace(), await moneyWorkspace()];
  const booker = await addPerson(me, "booker");
  const set = (body, call = me.call) => call("POST", me.api("reports/goals"), { year: String(year), month: "", ...body });
  sql("UPDATE jobs SET starts_on = ?, ends_on = ? WHERE id = ?", `${year}-01-01`, `${year}-01-01`, me.ids.job);
  await me.issued("invoice", { lines: [me.line({ model_id: me.ids.model, commission: 2000 })] });
  for (const [kind, target] of [["bookings", "4"], ["invoiced", "123456.78"], ["commission", "99"], ["faces", "3"]]) assert.equal((await set({ kind, target })).status, 201, kind);
  assert.equal((await set({ kind: "bookings", target: "5" })).status, 201, "setting it again changes it");
  assert.deepEqual(sql("SELECT kind, target FROM goals WHERE org_id = ? ORDER BY kind", me.ids.org).map((g) => ({ ...g })), [{ kind: "bookings", target: 5 }, { kind: "commission", target: 9900 }, { kind: "faces", target: 3 }, { kind: "invoiced", target: 12345678 }]);
  for (const bad of [{ kind: "profit", target: "1" }, { kind: "bookings", target: "0" }, { kind: "bookings", target: "1.5" }, { kind: "bookings", target: "-3" }, { kind: "invoiced", target: "lots" }, { kind: "bookings", target: "3", year: "1999" }, { kind: "bookings", target: "3", month: "13" }]) assert.equal((await set(bad)).status, 400, JSON.stringify(bad));
  assert.equal((await set({ kind: "bookings", target: "9" }, booker.call)).status, 403);
  const page = (await me.call("GET", me.page("reports/goals"))).data;
  assert.ok(page.includes("1 of 5, or 20%") && page.includes("£500.00 of £123,456.78") && page.includes("£100.00 of £99.00, or 101%") && page.includes("0 of 3"));
  const seen = await booker.call("GET", me.page("reports/goals"));
  assert.equal(seen.status, 200);
  assert.ok(seen.data.includes("1 of 5") && !/£|123,456|12345678|Commission|Invoiced|Set a goal/.test(seen.data));
  const [{ id }] = sql("SELECT id FROM goals WHERE org_id = ? AND kind = 'bookings'", me.ids.org);
  assert.equal((await other.call("DELETE", other.api(`reports/goals/${id}`))).status, 404);
  assert.equal((await booker.call("DELETE", me.api(`reports/goals/${id}`))).status, 403);
  assert.equal((await me.call("DELETE", me.api(`reports/goals/${id}`))).status, 200);
  assert.ok((await other.call("GET", other.page("reports/goals"))).data.includes("No goals for this year yet"));
});

test("the year in review compares the same days of both years", async () => {
  const [me, other] = [await moneyWorkspace(), await moneyWorkspace()];
  const { org, client, model, job } = me.ids;
  const add = (title, day) => { const id = crypto.randomUUID(); sql("INSERT INTO jobs (id, org_id, client_id, title, status, starts_on, ends_on, created_at, updated_at) VALUES (?, ?, ?, ?, 'done', ?, ?, 0, 0)", id, org, client, title, day, day); sql("INSERT INTO job_models (job_id, model_id, org_id) VALUES (?, ?, ?)", id, model, org); };
  sql("UPDATE jobs SET starts_on = ?, ends_on = ? WHERE id = ?", `${year}-01-01`, `${year}-01-01`, job);
  add("Same time last year", `${year - 1}-01-01`);
  add("Last new year's eve", `${year - 1}-12-31`);
  add("Years ago", `${year - 2}-06-01`);
  await me.issued("invoice", {});
  const read = async (query = "") => (await me.call("GET", me.page(`reports/review${query}`))).data;
  const line = (html, name) => (html.match(new RegExp(`${name}</th>(.*?)</tr>`))?.[1] ?? "").replace(/<[^>]+>/g, "|").split("|").filter(Boolean);
  const now = await read();
  const over = today === `${year}-12-31`;
  assert.deepEqual(line(now, "Confirmed bookings").slice(0, 2), ["1", over ? "2" : "1"], "last year is counted to the same day");
  if (!over) assert.deepEqual(line(now, "Confirmed bookings")[2], "The same");
  assert.deepEqual(line(now, "Invoiced before tax").slice(0, 3), ["£500.00", "£0.00", "Up £500.00"]);
  assert.deepEqual(line(now, "Clients booking for the first time").slice(0, 2), ["0", "0"], "they first booked two years ago");
  const past = await read(`?year=${year - 1}`);
  assert.deepEqual(line(past, "Confirmed bookings").slice(0, 3), ["2", "1", "Up 1, or 100%"]);
  assert.deepEqual(line(past, "Model days").slice(0, 2), ["2", "1"]);
  assert.ok(!past.includes("not since"), "they booked again");
  sql("UPDATE jobs SET status = 'cancelled' WHERE org_id = ? AND starts_on >= ?", org, `${year - 1}-01-01`);
  assert.ok((await read(`?year=${year - 1}`)).includes(`Booked in ${year - 2}, not since`));
  assert.equal((await (await addPerson(me, "booker")).call("GET", me.page("reports/review"))).status, 404);
  const empty = (await other.call("GET", other.page(`reports/review?year=${year - 4}`))).data;
  assert.ok(empty.includes("nothing to look back on") && !empty.includes("£500"));
});
