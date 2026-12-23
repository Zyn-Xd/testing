import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { agency } from "./bookings-helper.mjs";
import { visitor } from "./helper.mjs";

test("someone who turns a kind off isn't told, and everyone else still is", async () => {
  const me = await agency();
  const [booker, viewer] = [await me.person("booker"), await me.person("viewer")];
  const ada = await me.model("Ada");
  const day = addDays(todayIn("Europe/London"), 5);
  const { path } = await me.send(201, "POST", `models/${ada}/links`, { until: day });
  const addDates = async () => assert.equal((await visitor()("POST", `/api${path}`, { kind: "unavailable", startsOn: day, endsOn: day, note: "Exam" })).status, 201);
  const told = async (call) => (await me.send(200, "GET", "team/notices", undefined, call)).notices.filter((notice) => notice.text.startsWith("Ada added dates")).length;
  await addDates();
  assert.deepEqual([await told(booker), await told(viewer)], [1, 0]);
  await me.send(200, "PUT", "team/notices/choices", { on: ["answers", "applications"] }, booker);
  await me.send(400, "PUT", "team/notices/choices", { on: "all" }, booker);
  await addDates();
  assert.deepEqual([await told(booker), await told(me.call)], [1, 2]);
  await me.send(201, "POST", "team/news", { title: "Hello", body: "All" });
  assert.equal((await me.send(200, "GET", "team/notices", undefined, booker)).notices[0].text, "Announcement: Hello", "announcements always arrive");
  const page = (await booker("GET", me.page("team/notices"))).data;
  assert.ok(page.includes("Answers from models") && !page.includes("New people in the team"));
  assert.ok(!(await viewer("GET", me.page("team/notices"))).data.includes("What you’re told about"));
  await me.send(200, "PUT", "team/notices/choices", { on: ["dates"] }, booker);
  await addDates();
  assert.equal(await told(booker), 2);
});
