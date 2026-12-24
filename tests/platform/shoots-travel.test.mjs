import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { byDay, overlap, range, tooLate, warningsFor } from "../../lib/platform/shoots/journeys.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { sql } from "./clients-db.mjs";
import { visitor } from "./helper.mjs";

const day = (by = 0) => addDays(todayIn("Europe/London"), by);
const trip = (starts_on, starts_at, ends_at = "", rest = {}) => ({ id: "x", job_id: "a", job: "Coats", status: "confirmed", model_id: null, kind: "train", what: "One", starts_on, starts_at, ends_on: null, ends_at, place_from: "", place_to: "", ...rest });
const on = "2027-05-04";

test("two journeys overlap only when the times written down say so", () => {
  const nine = trip(on, "09:00", "11:00");
  assert.equal(overlap(nine, trip(on, "10:59", "12:00")), true);
  assert.equal(overlap(trip(on, "10:30"), nine), true, "the second only needs a start");
  assert.equal(overlap(nine, trip(on, "09:00")), true);
  for (const other of [trip(on, "11:00", "12:00"), trip(on, "", "10:00"), trip(on, "10:00", "", { kind: "stay" }), trip("2027-05-05", "09:30"), trip("2027-05-02", "10:00", "10:00", { kind: "car", ends_on: "2027-05-09" })]) assert.equal(overlap(nine, other), false, JSON.stringify(other));
  // Flying west can land earlier by the clock than it left. That says nothing about how long it took.
  assert.equal(overlap(trip(on, "10:00", "09:30"), trip(on, "10:15")), false);
  assert.equal(overlap(trip(on, "22:00", "06:00", { ends_on: "2027-05-05" }), trip("2027-05-05", "05:00")), true);
});

test("a journey is late only if it was for getting there", () => {
  const job = { starts_on: on, call_time: "09:00" };
  assert.equal(tooLate(trip(on, "07:00", "09:01"), job), true);
  assert.equal(tooLate(trip("2027-05-03", "20:00", "10:00", { ends_on: on }), job), true);
  assert.equal(tooLate(trip("2027-05-03", "", "", { ends_on: "2027-05-05" }), job), true);
  for (const fine of [trip(on, "07:00", "09:00"), trip(on, "18:00", "20:00"), trip(on, "", "10:00"), trip(on, "07:00"), trip("2027-05-03", "23:00", "01:00"), trip("2027-05-03", "15:00", "", { kind: "stay", ends_on: "2027-05-05" }), trip("2027-05-01", "09:00", "09:00", { kind: "car", ends_on: "2027-05-09" })]) assert.equal(tooLate(fine, job), false, JSON.stringify(fine));
  assert.equal(tooLate(trip(on, "07:00", "09:01"), { ...job, call_time: "" }), false);
});

test("lines go under the day they start and the day they end", () => {
  const stay = trip("2027-05-01", "15:00", "10:00", { id: "s", kind: "stay", ends_on: "2027-05-06" });
  const days = byDay([stay, trip(on, "09:00")], on, "2027-05-10");
  assert.deepEqual(days.map((d) => [d.day, d.entries.map((e) => e.moment)]), [[on, ["since", "start"]], ["2027-05-06", ["end"]]]);
  assert.deepEqual(byDay([stay], "2027-05-06", "2027-05-07").map((d) => d.entries.map((e) => e.moment)), [["end"]]);
  assert.deepEqual([range(on, null), range(on, "2027-05-01"), range(on, "2029-01-01")], [{ from: on, to: "2027-05-17" }, { from: on, to: "2027-05-17" }, { from: on, to: "2027-07-04" }]);
  assert.deepEqual(warningsFor({ lines: [trip(on, "07:00", "10:00"), trip(on, "08:00")], jobs: [{ id: "a", title: "Coats", starts_on: on, ends_on: on, call_time: "09:00" }], people: { a: [{ model_id: "m", name: "Ada" }] }, without: [], today: "2027-05-05" }), [], "nothing about what's over");
});

test("the agency sees every journey in one place, with what to check", async () => {
  const [me, other] = [await agency(), await agency()];
  const [ada, bea, cyn] = [await me.model("Ada"), await me.model("Bea"), await me.model("Cyn")];
  const make = (title, by, models, location, status = "confirmed") => me.booking({ title, starts_on: day(by), call_time: "09:00", location }, models, status);
  const [paris, rome, local, held] = [await make("Paris coats", 3, [ada, bea], "Rue de Test, Paris"), await make("Rome shoes", 4, [cyn], "Via Test, Rome"), await make("Home shoot", 5, [cyn], "Studio 5, Leeds"), await make("Maybe", 6, [ada], "Oslo", "option")];
  sql("INSERT INTO model_details (model_id, org_id, city) SELECT ?, id, 'Leeds' FROM orgs WHERE handle = ? ON CONFLICT (model_id) DO UPDATE SET city = excluded.city", cyn, me.handle);
  const line = (rest) => ({ model_id: ada, kind: "train", what: "Train 9001", starts_on: day(3), starts_at: "06:00", ends_on: null, ends_at: "09:30", place_from: "London", place_to: "Paris", reference: "SECRET1", ...rest });
  await me.send(200, "PUT", `bookings/${paris}/travel`, { items: [line(), line({ what: "=Flight 12", kind: "flight", starts_at: "08:00", ends_at: "" }), line({ kind: "stay", what: "Hotel Test", starts_at: "", ends_on: day(5), ends_at: "", place_to: "" })] });
  await me.send(200, "PUT", `bookings/${held}/travel`, { items: [line({ model_id: null, what: "Shared car", kind: "car", starts_on: day(6), ends_at: "" })] });

  const page = (at = "", call = me.call) => expect(200, call, "GET", me.page(`bookings/travel${at}`));
  const all = await page();
  for (const text of ["Train 9001", "Hotel Test", "Leaves", "Everyone: Ada", "Reference SECRET1", "Ada has two journeys at once", "Ada’s train Train 9001 gets in", "after the 09:00 call time of Paris coats", "Bea has no travel written down for Paris coats, but other people on it do.", "Cyn has no travel written down for Rome shoes. Their city is Leeds, and the location doesn’t mention it"]) assert.ok(all.includes(text), text);
  assert.ok(!all.includes("for Home shoot") && !all.includes("for Maybe"));
  const beas = await page(`?model=${bea}`);
  assert.ok(!beas.includes("Train 9001") && beas.includes("No journeys or stays for Bea") && beas.includes("Bea has no travel"));
  const narrow = await page(`?from=${day(4)}&to=${day(4)}`);
  assert.ok(narrow.includes("Already there") && !narrow.includes("Shared car") && !narrow.includes("Train 9001"));
  await page("?from=nonsense&to=0001-01-01&model=nobody");

  // People who only look never get what could change a ticket.
  const viewer = await me.person("viewer");
  assert.ok(!(await page("", viewer)).includes("SECRET1"));
  const [csv, seen] = [await me.send(200, "GET", "bookings/travel/export"), await me.send(200, "GET", "bookings/travel/export", undefined, viewer)];
  assert.ok(csv.includes("SECRET1") && csv.includes("'=Flight 12") && csv.includes("Paris coats,Confirmed") && !seen.includes("SECRET1") && seen.includes("Train 9001"));
  await other.send(200, "GET", "bookings/travel/export").then((text) => assert.ok(!text.includes("Train 9001")));
  assert.ok(!(await expect(200, other.call, "GET", other.page(`bookings/travel?model=${ada}`))).includes("Train 9001"));
  await expect(404, other.call, "GET", me.page("bookings/travel"));
  await expect(401, visitor(), "GET", me.api("bookings/travel/export"));

  await me.send(200, "POST", `bookings/${paris}/status`, { from: "confirmed", to: "cancelled" });
  assert.ok(!(await page()).includes("Train 9001"), "cancelled work isn't travelled to");
  assert.ok(local && rome);
});
