import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { ownDays } from "../../lib/platform/shoots/own-days.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";
import { account } from "./me-helper.mjs";

const today = todayIn("Europe/London");
const day = (by = 0) => addDays(today, by);
const password = "a long test password";

test("each day that has come is listed once, with what counts and what was sent last", () => {
  const times = { starts: "09:00", ends: "17:00", break_minutes: 0 };
  const sent = (id, on, state) => ({ id, job_id: "a", day: on, ...times, note: "", state, reply: "" });
  const days = ownDays({
    jobs: [{ id: "a", title: "Coats", starts_on: "2027-05-01", ends_on: "2027-05-09" }], since: "2027-05-03", today: "2027-05-06",
    noted: [{ job_id: "a", day: "2027-05-03", ...times }],
    sent: [sent("1", "2027-05-04", "refused"), sent("2", "2027-05-04", "waiting"), sent("3", "2027-05-05", "agreed")],
  });
  assert.deepEqual(days.map((d) => [d.day, Boolean(d.noted), d.sent?.id ?? null]), [["2027-05-06", false, null], ["2027-05-05", false, null], ["2027-05-04", false, "2"], ["2027-05-03", true, null]]);
});

async function start(from = -2, to = 1) {
  const me = await agency();
  const [ada, bea] = [await me.model("Ada"), await me.model("Bea")];
  const job = await me.booking({ title: "Coats", starts_on: day(from), ends_on: day(to) }, [ada], "confirmed");
  const mine = await account(me, ada);
  const hours = (rest = {}) => ({ job, day: day(-1), starts: "09:00", ends: "18:30", break_minutes: 30, note: "", ...rest });
  const lines = () => sql("SELECT * FROM job_hours WHERE job_id = ? ORDER BY day", job);
  const answer = (status, id, body, call = me.call) => me.send(status, "PUT", `bookings/sent-hours/${id}`, body, call);
  return { me, ada, bea, job, mine, hours, lines, answer };
}

test("a model sends their hours, and they count once the agency agrees", async () => {
  const { me, ada, job, mine, hours, lines, answer } = await start();
  const { id } = await mine.send(201, "POST", "hours", hours({ note: "Lunch was late" }));
  assert.equal(lines().length, 0, "nothing counts yet");
  assert.ok((await mine.page("hours")).includes("Waiting for an answer"));
  const list = await expect(200, me.call, "GET", me.page("bookings/hours"));
  for (const text of ["09:00 to 18:30", "30 min break, 9 h worked", "They wrote: Lunch was late", "by Ada Test"]) assert.ok(list.includes(text), text);
  assert.ok((await expect(200, me.call, "GET", me.page("todo"))).includes("Hours to agree"));
  assert.ok((await expect(200, me.call, "GET", me.page("team/notices"))).includes("Ada sent their hours for Coats"));

  const both = await Promise.all([1, 2, 3].map(() => me.call("PUT", me.api(`bookings/sent-hours/${id}`), { answer: "yes" })));
  assert.deepEqual(both.map(({ status }) => status).sort(), [200, 409, 409]);
  assert.deepEqual(lines().map(({ model_id, day: on, starts, ends, break_minutes, note }) => [model_id, on, starts, ends, break_minutes, note]), [[ada, day(-1), "09:00", "18:30", 30, "Lunch was late"]]);
  assert.equal(sql("SELECT state FROM sent_hours WHERE id = ?", id)[0].state, "agreed");
  assert.ok((await mine.page()).includes("were agreed."));
  assert.ok((await mine.page("hours")).includes("On the booking"));
  assert.ok((await me.read(job)).history.some((line) => line.action === "Noted hours"));
  await answer(409, id, { answer: "no", reply: "Too late" });
  await mine.send(409, "DELETE", `hours/${id}`);
  await mine.send(409, "POST", "hours", hours());

  // Taken off the booking, the day can be sent again.
  await me.send(200, "DELETE", `bookings/${job}/hours/${lines()[0].id}`);
  await mine.send(201, "POST", "hours", hours());
});

test("hours turned down come back with the reason, and can be sent again", async () => {
  const { me, mine, hours, lines, answer } = await start();
  const { id } = await mine.send(201, "POST", "hours", hours());
  await answer(400, id, { answer: "no", reply: " " });
  await answer(400, id, { answer: "perhaps" });
  await answer(200, id, { answer: "no", reply: "The client says 18:00" });
  assert.ok((await mine.page()).includes("weren’t agreed: The client says 18:00"));
  const page = await mine.page("hours");
  assert.ok(page.includes("They said: The client says 18:00") && page.includes('value="18:30"'));
  await answer(409, id, { answer: "yes" });
  const { id: second } = await mine.send(201, "POST", "hours", hours({ ends: "18:00" }));
  // Changing them while they wait makes the old ones unanswerable.
  const { id: third } = await mine.send(201, "POST", "hours", hours({ ends: "18:15" }));
  await answer(404, second, { answer: "yes" });
  await answer(200, third, { answer: "yes" });
  assert.deepEqual(lines().map((line) => line.ends), ["18:15"]);
  const { id: other } = await mine.send(201, "POST", "hours", hours({ day: day(-2) }));
  await mine.send(200, "DELETE", `hours/${other}`);
  assert.ok(!(await expect(200, me.call, "GET", me.page("todo"))).includes("Hours to agree"));
});

test("agreeing never replaces hours that are already there", async () => {
  const { me, ada, job, mine, hours, lines, answer } = await start();
  const { id } = await mine.send(201, "POST", "hours", hours());
  const note = (ends) => me.send(201, "POST", `bookings/${job}/hours`, { model: ada, day: day(-1), starts: "10:00", ends, break_minutes: 0, note: "Private" });
  await note("16:00");
  await note("16:30"); // The agency's own notes still replace each other.
  const { error } = await answer(409, id, { answer: "yes" });
  assert.match(error, /already has hours/);
  assert.deepEqual(lines().map((line) => line.ends), ["16:30"]);
  assert.equal(sql("SELECT state FROM sent_hours WHERE id = ?", id)[0].state, "waiting");
  assert.ok((await expect(200, me.call, "GET", me.page("bookings/hours"))).includes("The booking already has 10:00 to 16:30"));
  const page = await mine.page("hours");
  assert.ok(page.includes("10:00 to 16:30") && !page.includes("Private"), "the agency's note stays with them");
  await answer(200, id, { answer: "no", reply: "We have 16:30" });

  // Someone who came off the booking can't get hours on it.
  const { id: late } = await mine.send(201, "POST", "hours", hours({ day: day(-2) }));
  sql("DELETE FROM job_models WHERE job_id = ? AND model_id = ?", job, ada);
  await answer(404, late, { answer: "yes" });
  assert.equal(sql("SELECT state FROM sent_hours WHERE id = ?", late)[0].state, "waiting");
  assert.ok((await expect(200, me.call, "GET", me.page("bookings/hours"))).includes("They aren’t on this booking any more"));
});

test("only for days worked on their own confirmed jobs", async () => {
  const { me, ada, bea, mine, hours } = await start();
  const hers = await me.booking({ title: "Bea’s shoot", starts_on: day(-1) }, [bea], "confirmed");
  const held = await me.booking({ title: "Held", starts_on: day(-1) }, [ada], "option");
  const old = await me.booking({ title: "Long ago", starts_on: day(-120) }, [ada], "confirmed");
  for (const job of [hers, held, "nothing"]) await mine.send(404, "POST", "hours", hours({ job }));
  await mine.send(409, "POST", "hours", hours({ job: old, day: day(-120) }));
  for (const bad of [{ day: day(1) }, { day: day(-3) }, { day: "soon" }, { starts: "" }, { ends: "25:00" }, { break_minutes: 570 }, { break_minutes: "30" }, { note: "x".repeat(301) }]) await mine.send(400, "POST", "hours", hours(bad));
  await mine.send(201, "POST", "hours", hours({ starts: "20:00", ends: "02:00", break_minutes: 0 }));
  const page = await mine.page("hours");
  assert.ok(page.includes("6 h worked") && !page.includes("Bea’s shoot") && !page.includes("Held") && !page.includes("Long ago"));
});

test("nobody else can send, see or answer them", async () => {
  const [{ me, ada, bea, mine, hours, answer }, other] = [await start(), await agency()];
  const hers = await account(me, bea, { name: "Bea Test" });
  const { id } = await mine.send(201, "POST", "hours", hours());
  await hers.send(404, "POST", "hours", hours());
  await hers.send(409, "DELETE", `hours/${id}`);
  await expect(401, visitor(), "POST", `/api/studio/me/${ada}/hours`, hours());
  await expect(404, hers.call, "POST", `/api/studio/me/${ada}/hours`, hours());
  await expect(404, me.call, "DELETE", `/api/studio/me/${ada}/hours/${id}`);
  const [booker, viewer] = [await me.person("booker"), await me.person("viewer")];
  await answer(403, id, { answer: "yes" }, viewer);
  await expect(404, viewer, "GET", me.page("bookings/hours"));
  await other.send(404, "PUT", `bookings/sent-hours/${id}`, { answer: "yes" });
  await expect(404, other.call, "GET", me.page("bookings/hours"));
  const data = (await expect(200, mine.call, "GET", "/api/studio/account/data"));
  assert.ok(JSON.stringify(data).includes("hours_sent"));
  await answer(200, id, { answer: "yes" }, booker);
});

test("a guardian can send them, and erasing the model takes them away", async () => {
  const { me, ada, mine, hours } = await start(-2, -1);
  const mum = await account(me, ada, { who: "guardian", name: "Mum Test" });
  await mum.send(201, "POST", "hours", hours());
  assert.ok((await expect(200, me.call, "GET", me.page("bookings/hours"))).includes("by Mum Test"));
  assert.ok((await mine.page("hours")).includes("Waiting for an answer"));
  await me.send(200, "PUT", `models/${ada}/status`, { status: "archived" });
  await me.send(200, "POST", "erase", { kind: "models", id: ada, password });
  assert.deepEqual(sql("SELECT s.id FROM sent_hours s JOIN orgs o ON o.id = s.org_id WHERE o.handle = ?", me.handle), []);
  assert.ok(!(await expect(200, me.call, "GET", me.page("team/notices"))).includes("sent their hours"));
});
