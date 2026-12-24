import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { clockIn, lateness, stepsLeft } from "../../lib/platform/shoots/steps.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";
import { account } from "./me-helper.mjs";

const today = todayIn("Europe/London");
const day = (by = 0) => addDays(today, by);

test("who is late, and what is left to say", () => {
  const now = { day: "2027-05-04", clock: "09:20" };
  const late = (said, rest = {}) => lateness({ said: said.map(([step, clock]) => ({ step, clock })), call: "09:00", day: "2027-05-04", now, ...rest });
  assert.deepEqual(late([]), { kind: "waiting", after: 20 });
  assert.deepEqual(late([["way", "08:30"]]), { kind: "waiting", after: 20 });
  assert.deepEqual(late([["here", "09:05"]]), { kind: "came", after: 5 });
  assert.equal(late([["here", "09:00"]]), null);
  assert.equal(late([["done", "09:10"]]), null, "someone who finished was there");
  assert.equal(late([], { call: "" }), null);
  assert.equal(late([], { call: "09:20" }), null, "on the minute isn't late");
  for (const rest of [{ day: "2027-05-05" }, { day: "2027-05-03" }, { over: true }]) assert.equal(late([], rest), null);
  assert.deepEqual([[], ["way"], ["here"], ["way", "done"]].map((said) => stepsLeft(said.map((step) => ({ step }))).join()), ["way,here,done", "here,done", "done", ""]);
  assert.equal(clockIn("America/New_York", Date.parse("2027-01-05T04:30:00Z")), "23:30");
  assert.equal(clockIn("Europe/London", Date.parse("2027-01-05T00:05:00Z")), "00:05");
});

async function start(fields = {}) {
  const me = await agency();
  const [ada, bea] = [await me.model("Ada"), await me.model("Bea")];
  const job = await me.booking({ title: "Coats", starts_on: day(-1), ends_on: day(1), call_time: "00:00", location: "Studio 5", ...fields }, [ada, bea], "confirmed");
  const mine = await account(me, ada);
  const page = (at = "", call = me.call) => expect(200, call, "GET", me.page(`bookings/today${at}`));
  const marks = () => sql("SELECT * FROM shoot_marks WHERE job_id = ? ORDER BY created_at, rowid", job);
  return { me, ada, bea, job, mine, page, marks };
}

test("a model taps their way through the day, each thing once", async () => {
  const { me, job, mine, page, marks } = await start();
  assert.ok((await mine.page()).includes("Open today"));
  const own = await mine.page("day");
  for (const text of ["I’m on my way", "I’m here", "I’ve finished", "Studio 5", "Your location is never asked for or kept."]) assert.ok(own.includes(text), text);
  const late = await page();
  assert.ok(late.includes("2 people haven’t said they’re there") && late.includes("after the call time") && late.includes("Nobody’s location is asked for or kept"));

  const both = await Promise.all([1, 2, 3].map(() => mine.call("POST", `/api/studio${mine.base}/day`, { job, step: "way" })));
  assert.deepEqual(both.map(({ status }) => status).sort(), [201, 409, 409]);
  await mine.send(201, "POST", "day", { job, step: "here" });
  await mine.send(409, "POST", "day", { job, step: "way" });
  await mine.send(400, "POST", "day", { job, step: "lunch" });
  const list = await page();
  assert.ok(list.includes("One person hasn’t said they’re there") && list.includes("On the way ") && list.includes(">Here<"));

  // Only the last tap can be undone, and only for a few minutes.
  const [way, here] = marks().map((mark) => mark.id);
  await mine.send(409, "DELETE", `day/${way}`);
  await mine.send(200, "DELETE", `day/${here}`);
  await mine.send(201, "POST", "day", { job, step: "done" });
  const done = marks().at(-1).id;
  assert.ok((await mine.page("day")).includes("That’s everything for today."));
  sql("UPDATE shoot_marks SET created_at = created_at - 660000 WHERE id = ?", done);
  await mine.send(409, "DELETE", `day/${done}`);
  assert.ok(!(await mine.page("day")).includes("Undo"));
  await me.send(200, "DELETE", `bookings/today/${done}`);
  assert.equal(marks().length, 1);
});

test("the agency notes it for someone who phones, now or at a time, and can take it off", async () => {
  const { me, bea, job, mine, page, marks } = await start();
  const [booker, viewer] = [await me.person("booker"), await me.person("viewer")];
  const note = (status, rest, call = booker) => me.send(status, "POST", "bookings/today", { job, model: bea, day: today, ...rest }, call);
  await note(403, { step: "way" }, viewer);
  await note(201, { step: "way" });
  await note(201, { step: "here", clock: "00:00" });
  await note(409, { step: "here" });
  await note(400, { step: "done", clock: "9am" });
  await note(400, { step: "done", day: day(1) });
  await note(400, { step: "done", day: day(-1) }); // It has to say when.
  await note(201, { step: "done", day: day(-1), clock: "23:50" });
  await note(409, { step: "way", day: day(-3), clock: "10:00" });
  assert.deepEqual(marks().map(({ step, day: on, by_agency }) => [step, on, by_agency]), [["way", today, 1], ["here", today, 1], ["done", day(-1), 1]]);
  assert.ok((await page()).includes("Here 00:00 (noted by The booker)"));
  const look = await page("", viewer);
  assert.ok(look.includes("Bea") && !look.includes("Take off “Here”"));
  const history = (await me.read(job)).history;
  assert.ok(history.some((line) => line.action === "Noted on the day: here" && line.detail.startsWith("Bea, ")));
  const yesterday = await page(`?day=${day(-1)}`);
  assert.ok(yesterday.includes("Finished 23:50") && !yesterday.includes("haven’t said"));
  const [way, here] = marks().map((mark) => mark.id);
  await me.send(409, "DELETE", `bookings/today/${way}`);
  await me.send(403, "DELETE", `bookings/today/${here}`, undefined, viewer);
  await me.send(200, "DELETE", `bookings/today/${here}`);
  await me.send(404, "DELETE", `bookings/today/${here}`);
  assert.ok((await me.read(job)).history.some((line) => line.action === "Took off from the day: here"));
  // The model sees what was noted for them, and only takes back their own.
  const hers = await account(me, bea, { name: "Bea Test" });
  assert.ok((await hers.page("day")).includes("noted by "));
  await hers.send(409, "DELETE", `day/${way}`);
  await mine.send(409, "DELETE", `day/${way}`);
});

test("only on the day, for confirmed work of their own", async () => {
  const { me, ada, bea, job, mine } = await start({ starts_on: day(1), ends_on: day(2) });
  assert.ok(!(await mine.page()).includes("Open today"));
  assert.ok((await mine.page("day")).includes("The next one is Coats"));
  await mine.send(404, "POST", "day", { job, step: "way" });
  const [hers, held] = [await me.booking({ title: "Bea’s shoot", starts_on: day(5) }, [bea], "confirmed"), await me.booking({ title: "Held", starts_on: today }, [ada], "option")];
  for (const other of [hers, held, "nothing"]) await mine.send(404, "POST", "day", { job: other, step: "way" });
  assert.ok(!(await mine.page("day")).includes("Held"));
  await me.send(409, "POST", "bookings/today", { job: held, model: ada, day: today, step: "way" });
});

test("another workspace, a stranger and an erased model", async () => {
  const [{ me, ada, bea, job, mine, page }, other] = [await start(), await agency()];
  const { id } = await mine.send(201, "POST", "day", { job, step: "way" });
  const body = { job, model: ada, day: today, step: "here" };
  await expect(401, visitor(), "POST", `/api/studio/me/${ada}/day`, { job, step: "here" });
  await expect(404, me.call, "POST", `/api/studio/me/${ada}/day`, { job, step: "here" });
  await other.send(404, "POST", "bookings/today", body);
  await other.send(404, "DELETE", `bookings/today/${id}`);
  await me.send(404, "POST", "bookings/today", { ...body, model: await other.model("Eve") });
  await expect(404, other.call, "GET", me.page("bookings/today"));
  assert.ok(!(await expect(200, other.call, "GET", other.page("bookings/today"))).includes("Coats"));
  for (const odd of ["?day=nonsense", "?day=0001-01-01", "?day=2027-02-31"]) assert.ok((await page(odd)).includes("Today’s shoots"));
  await me.send(201, "POST", "bookings/today", { job, model: bea, day: today, step: "here" });
  await me.send(200, "PUT", `models/${bea}/status`, { status: "archived" });
  await me.send(200, "POST", "erase", { kind: "models", id: bea, password: "a long test password" });
  assert.deepEqual(sql("SELECT id FROM shoot_marks WHERE model_id = ?", bea), []);
  assert.ok(!(await me.read(job)).history.some((line) => line.detail.includes("Bea")));
});
