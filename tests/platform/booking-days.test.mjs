import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { dayLines, onDay } from "../../lib/platform/bookings/day-times.ts";
import { itineraryDays } from "../../lib/platform/shoots/itinerary-lines.ts";
import { whenSaid } from "../../lib/platform/shoots/steps.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { account } from "./me-helper.mjs";

const today = todayIn("Europe/London");
const day = (by = 0) => addDays(today, by);

test("a day's own time and place win, and the rest is as on the booking", () => {
  const usual = { call_time: "09:00", location: "Studio 5" };
  const days = [{ day: "2027-05-05", call_time: "11:00", location: "" }, { day: "2027-05-06", call_time: "", location: "The beach" }];
  assert.deepEqual(onDay(usual, days, "2027-05-04"), usual);
  assert.deepEqual(onDay(usual, days, "2027-05-05"), { call_time: "11:00", location: "Studio 5" });
  assert.deepEqual(onDay(usual, days, "2027-05-06"), { call_time: "09:00", location: "The beach" });
  assert.deepEqual(dayLines(days).map((line) => line.split(": ")[1]), ["11:00", "The beach"]);
  const plan = { id: "j", title: "Coats", starts_on: "2027-05-04", ends_on: "2027-05-06", ...usual, schedule: [], travel: [], days };
  const steps = itineraryDays(plan).map((one) => one.steps.map((step) => `${step.time} ${step.what} ${step.detail}`));
  assert.deepEqual(steps, [["09:00 Call time Studio 5"], ["11:00 Call time Studio 5"], ["09:00 Call time The beach"]]);
  const said = [{ step: "here", clock: "18:00" }, { step: "done", clock: "01:30" }];
  assert.deepEqual([whenSaid(said[0], said), whenSaid(said[1], said), whenSaid(said[1], [said[1]])], ["18:00", "01:30 the next morning", "01:30"]);
});

test("each day can start at another time, and everyone sees it", async () => {
  const me = await agency();
  const ada = await me.model("Ada");
  const job = await me.booking({ title: "Coats", starts_on: day(-1), ends_on: day(1), call_time: "00:00", location: "Studio 5" }, [ada], "confirmed");
  const save = (status, days, call) => me.send(status, "PUT", `bookings/${job}/days`, { days }, call);
  const one = (by, call_time = "", location = "") => ({ day: day(by), call_time, location });
  await save(403, [], await me.person("viewer"));
  await save(400, [one(0, "9am")]);
  await save(400, [one(0, "09:00"), one(0, "10:00")]);
  await save(409, [one(2, "09:00")]);
  await save(200, [one(-1), one(0, "23:59", "The beach"), one(1, "11:00")]);
  assert.deepEqual((await me.read(job)).days, [one(0, "23:59", "The beach"), one(1, "11:00")], "days left empty aren't kept");
  assert.ok((await me.read(job)).history[0].detail.includes("23:59, The beach"));

  // Today's own call time decides who is late.
  const shoots = await expect(200, me.call, "GET", me.page("bookings/today"));
  assert.ok(shoots.includes("Call time 23:59") && shoots.includes("The beach") && !shoots.includes("haven’t said") && !shoots.includes("hasn’t said"));
  assert.ok((await expect(200, me.call, "GET", me.page(`bookings/${job}`))).includes("Day by day"));
  assert.ok((await expect(200, me.call, "GET", me.page(`bookings/${job}/sheet`))).includes("Days that differ"));
  assert.ok((await expect(200, me.call, "GET", me.api(`bookings/${job}/calendar`))).replace(/\r\n /g, "").includes("23:59\\, The beach"));
  assert.ok((await expect(200, me.call, "GET", me.api("bookings/calendar"))).replace(/\r\n /g, "").includes("23:59\\, The beach"));
  const mine = await account(me, ada);
  assert.ok((await mine.page("day")).includes("23:59"));
  assert.ok((await mine.page("work")).includes("Days that differ"));
  assert.ok((await mine.page(`work/${job}`)).includes("The beach"));

  // A copy takes them along, moved to its own dates. Days that leave the booking are cleared.
  const { id: copy } = await me.send(201, "POST", `bookings/${job}/copy`, { starts_on: day(29) });
  assert.deepEqual((await me.read(copy)).days, [one(30, "23:59", "The beach"), one(31, "11:00")]);
  sql("UPDATE jobs SET ends_on = ? WHERE id = ?", day(30), copy);
  assert.deepEqual((await me.read(copy)).days.map((d) => d.day), [day(30)]);
  sql("UPDATE jobs SET starts_on = NULL, ends_on = NULL, status = 'enquiry' WHERE id = ?", copy);
  assert.deepEqual((await me.read(copy)).days, []);
  await save(200, []);
  assert.deepEqual((await me.read(job)).days, []);
  const other = await agency();
  await other.send(404, "PUT", `bookings/${job}/days`, { days: [] });
});

test("a shoot that runs past midnight is finished on the day it belongs to", async () => {
  const me = await agency();
  const [ada, bea] = [await me.model("Ada"), await me.model("Bea")];
  // A place where it's the middle of the night right now, so this doesn't wait for one here.
  const at = (hour) => {
    const by = ((hour - new Date().getUTCHours() + 36) % 24) - 12;
    return `Etc/GMT${by > 0 ? "-" : "+"}${Math.abs(by)}`;
  };
  const night = at(2);
  sql("UPDATE orgs SET timezone = ? WHERE handle = ?", night, me.handle);
  const last = addDays(todayIn(night), -1);
  const job = await me.booking({ title: "Night shoot", starts_on: last, ends_on: last, call_time: "18:00" }, [ada, bea], "confirmed");
  const [mine, hers] = [await account(me, ada), await account(me, bea, { name: "Bea Test" })];
  await mine.send(404, "POST", "day", { job, day: last, step: "done" });
  for (const model of [ada, bea]) await me.send(201, "POST", "bookings/today", { job, model, day: last, step: "here", clock: "18:05" });
  assert.ok((await mine.page()).includes("Night shoot"));
  const page = await mine.page("day");
  assert.ok(page.includes("Last night’s shoot") && page.includes("I’ve finished") && !page.includes("I’m here"));
  await mine.send(404, "POST", "day", { job, step: "done" });
  await mine.send(201, "POST", "day", { job, day: last, step: "done" });
  assert.equal(sql("SELECT day FROM shoot_marks WHERE job_id = ? AND step = 'done'", job)[0].day, last);
  const after = await mine.page("day");
  assert.ok(after.includes("the next morning") && after.includes("Undo"));
  assert.ok((await expect(200, me.call, "GET", me.page(`bookings/today?day=${last}`))).includes("the next morning"));
  sql("UPDATE shoot_marks SET created_at = created_at - 660000 WHERE job_id = ?", job);
  assert.ok(!(await mine.page("day")).includes("Night shoot"));
  // By breakfast the page has moved on.
  sql("UPDATE orgs SET timezone = ? WHERE handle = ?", at(8), me.handle);
  assert.ok(!(await hers.page("day")).includes("Last night’s shoot"));
});
