import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";

const today = todayIn("Europe/London");

test("a calendar link follows options and confirmed work until it is cancelled", async () => {
  const me = await agency();
  const ada = await me.model("Ada");
  const { path } = await me.send(201, "POST", "calendar-links", { until: addDays(today, 365) });
  const guest = visitor();
  const read = async () => (await guest("GET", path));
  assert.ok(!(await read()).data.includes("VEVENT"));
  await me.booking({ title: "Coat shoot", starts_on: today, notes: "Private" }, [ada], "confirmed");
  await me.booking({ title: "Only asked", starts_on: today }, [ada]);
  await me.booking({ title: "Long ago", starts_on: addDays(today, -200) }, [ada], "confirmed");
  const file = await read();
  assert.match(file.headers.get("content-type"), /text\/calendar/);
  assert.ok(file.data.includes("SUMMARY:Coat shoot") && file.data.includes("X-WR-CALNAME") && file.data.includes("Models: Ada"));
  for (const text of ["Only asked", "Long ago", "Private"]) assert.ok(!file.data.includes(text), text);
  const [{ id }] = sql("SELECT id FROM calendar_links WHERE org_id = (SELECT id FROM orgs WHERE handle = ?)", me.handle);
  await me.send(404, "DELETE", `calendar-links/${id}`, undefined, await me.person("manager"));
  await me.send(200, "DELETE", `calendar-links/${id}`);
  assert.equal((await read()).status, 404);
});

test("it stops when the person leaves the workspace", async () => {
  const me = await agency();
  const viewer = await me.person("viewer");
  const { path } = await me.send(201, "POST", "calendar-links", { until: today }, viewer);
  const guest = visitor();
  assert.equal((await guest("GET", path)).status, 200);
  sql("DELETE FROM members WHERE role = 'viewer' AND org_id = (SELECT id FROM orgs WHERE handle = ?)", me.handle);
  assert.equal((await guest("GET", path)).status, 404);
  assert.equal((await guest("GET", "/api/s/calendar/nonsense")).status, 404);
});
