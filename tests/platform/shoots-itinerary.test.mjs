import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, todayIn } from "../../lib/platform/bookings/days.ts";
import { itineraryCalendar, itineraryDays } from "../../lib/platform/shoots/itinerary-lines.ts";
import { agency, expect } from "./bookings-helper.mjs";
import { visitor } from "./helper.mjs";
import { account } from "./me-helper.mjs";

const day = (by = 0) => addDays(todayIn("Europe/London"), by);
const trip = (rest) => ({ kind: "flight", what: "XX 1", starts_on: "2027-05-03", starts_at: "18:00", ends_on: null, ends_at: "19:30", place_from: "London", place_to: "Paris", reference: "ABC", ...rest });
const plan = {
  id: "j", title: "Coats, winter", starts_on: "2027-05-04", ends_on: "2027-05-05", call_time: "09:00", location: "Studio 5",
  schedule: [{ day: "2027-05-04", time: "08:30", what: "Breakfast", place: "" }],
  travel: [trip(), trip({ kind: "stay", what: "Hotel Test", starts_at: "", ends_on: "2027-05-06", ends_at: "10:00", place_from: "1 Test Street", place_to: "", reference: "" }), trip({ what: "XX 2", starts_on: "2027-05-06", starts_at: "12:00", ends_at: "11:30" })],
};

test("everything comes in the order it happens", () => {
  const days = itineraryDays(plan);
  assert.deepEqual(days.map((d) => [d.day.slice(8), d.shoot, d.steps.map((s) => `${s.time} ${s.what}`)]), [
    ["03", null, [" Place to stay: Hotel Test", "18:00 Flight: XX 1"]],
    ["04", 1, ["08:30 Breakfast", "09:00 Call time"]],
    ["05", 2, []],
    ["06", null, ["10:00 Leave: Hotel Test", "12:00 Flight: XX 2"]],
  ]);
  assert.equal(days[0].steps[1].detail, "London to Paris, gets in 19:30");
});

test("the calendar file has the job and each journey, with nothing ending before it starts", () => {
  const file = itineraryCalendar(plan, plan.title, new Date("2027-01-01T00:00:00Z"));
  for (const line of ["UID:job-j@model-site", "DTSTART;VALUE=DATE:20270504", "DTEND;VALUE=DATE:20270506", "SUMMARY:Coats\\, winter", "UID:travel-j-0@model-site", "DTSTART:20270503T180000", "DTEND:20270503T193000", "DTEND;VALUE=DATE:20270507", "DTSTART:20270506T120000"]) assert.ok(file.includes(`${line}\r\n`), line);
  assert.ok(!file.includes("DTEND:20270506T113000"));
  assert.equal(file.split("BEGIN:VEVENT").length, 5);
});

test("a model has their own plans for a confirmed job, and nobody else's", async () => {
  const me = await agency();
  const [ada, bea, client] = [await me.model("Ada"), await me.model("Bea Private"), await me.client("Acme")];
  const job = await me.booking({ title: "Paris coats", client_id: client, starts_on: day(3), call_time: "09:00", location: "Rue de Test", notes: "Staff only", sheet_notes: "Bring a coat" }, [ada, bea], "confirmed");
  const line = (rest) => ({ ...trip({ starts_on: day(2) }), model_id: ada, ...rest });
  await me.send(200, "PUT", `bookings/${job}/travel`, { items: [line({}), line({ model_id: bea, what: "Hers 7", reference: "HERS" }), line({ model_id: null, what: "Shared van", kind: "car", starts_on: day(3), starts_at: "07:30", ends_at: "" })] });
  await me.send(200, "PUT", `bookings/${job}/contacts`, { items: [{ name: "Shown Person", role: "Producer", phone: "0100", email: "", show_details: true }, { name: "Quiet Person", role: "", phone: "0999", email: "", show_details: false }] });
  const [mine, hers] = [await account(me, ada), await account(me, bea, { name: "Bea Test" })];
  assert.ok((await mine.page("work")).includes(`/me/${ada}/work/${job}`));
  const page = await mine.page(`work/${job}`);
  for (const text of ["Paris coats", "Flight: XX 1", "Reference ABC", "Shared van", "Call time", "Bring a coat", "0100", "Quiet Person", "The day of the job"]) assert.ok(page.includes(text), text);
  for (const text of ["Hers 7", "HERS", "Bea Private", "Staff only", "0999"]) assert.ok(!page.includes(text), text);
  const file = await mine.send(200, "GET", `work/${job}/calendar`);
  assert.ok(file.includes("SUMMARY:Flight: XX 1") && file.includes("SUMMARY:Car: Shared van") && !file.includes("Hers 7"));

  const solo = await me.booking({ title: "Ada only", starts_on: day(5) }, [ada], "confirmed");
  const held = await me.booking({ title: "Held", starts_on: day(6) }, [ada], "option");
  for (const [who, id] of [[hers, solo], [mine, held], [mine, "nothing"]]) {
    await expect(404, who.call, "GET", `${who.base}/work/${id}`);
    await who.send(404, "GET", `work/${id}/calendar`);
  }
  assert.ok((await mine.page("work/past")).includes("Earlier work"), "the other page under work still opens");
  await expect(401, visitor(), "GET", `/api/studio/me/${ada}/work/${job}/calendar`);
  await expect(404, me.call, "GET", `/api/studio/me/${ada}/work/${job}/calendar`);
  await me.send(200, "POST", `bookings/${job}/status`, { from: "confirmed", to: "cancelled" });
  await mine.send(404, "GET", `work/${job}/calendar`);
});
