import assert from "node:assert/strict";
import { test } from "node:test";
import { bookingsCalendar } from "../../lib/platform/bookings/calendar.ts";
import { changesText } from "../../lib/platform/bookings/changes.ts";
import { addDays, datesText, daysBetween, optionRuns, rankName, todayIn, weekOf } from "../../lib/platform/bookings/days.ts";
import { movesFrom, statuses, whyNot } from "../../lib/platform/bookings/status.ts";

const facts = { starts_on: "2027-01-10", ends_on: "2027-01-12", models: 1, today: "2027-01-12" };

test("a booking only moves where the rules allow", () => {
  const allowed = statuses.flatMap((from) => statuses.filter((to) => whyNot({ ...facts, from, to }) === null).map((to) => `${from} ${to}`));
  assert.deepEqual(allowed.sort(), ["cancelled enquiry", "confirmed cancelled", "confirmed done", "confirmed option", "done confirmed", "enquiry cancelled", "enquiry confirmed", "enquiry option", "option cancelled", "option confirmed", "option enquiry"]);
  for (const from of statuses) for (const [to] of movesFrom(from)) assert.equal(whyNot({ ...facts, from, to }), null);
});

test("options and confirmed bookings need dates and a model", () => {
  for (const to of ["option", "confirmed"]) {
    assert.match(whyNot({ ...facts, from: "enquiry", to, starts_on: null, ends_on: null }), /dates/);
    assert.match(whyNot({ ...facts, from: "enquiry", to, models: 0 }), /model/);
  }
  assert.equal(whyNot({ ...facts, from: "enquiry", to: "cancelled", starts_on: null, models: 0 }), null);
  assert.match(whyNot({ ...facts, from: "confirmed", to: "done", today: "2027-01-11" }), /last day/);
  assert.match(whyNot({ ...facts, from: "confirmed", to: "done", ends_on: null, today: "2027-01-09" }), /last day/);
});

test("days, weeks and names", () => {
  assert.deepEqual([addDays("2028-02-28", 1), addDays("2027-01-01", -1), daysBetween("2027-03-27", "2027-03-29")], ["2028-02-29", "2026-12-31", 2]);
  assert.deepEqual([weekOf("2027-01-03")[0], weekOf("2027-01-04")[0], weekOf("2027-01-04")[6]], ["2026-12-28", "2027-01-04", "2027-01-10"]);
  assert.equal(todayIn("Pacific/Kiritimati", new Date("2027-01-01T12:00:00Z")), "2027-01-02");
  assert.deepEqual([datesText(null, null), datesText("2027-01-03", "2027-01-03"), datesText("2027-01-03", "2027-02-01")], ["No dates yet", "3 Jan 2027", "3 Jan 2027 to 1 Feb 2027"]);
  assert.deepEqual([rankName(1), rankName(6)], ["First option", "Number 6 option"]);
});

test("days in a row with the same place are joined", () => {
  const on = (day, rank, state = "live") => ({ model_id: "m", day, rank, state, expires_on: null });
  assert.deepEqual(optionRuns([on("2027-01-01", 1), on("2027-01-02", 1), on("2027-01-03", 2), on("2027-01-05", 2), on("2027-01-06", 1, "released"), on("2027-01-07", 3, "released")]), [
    { from: "2027-01-01", to: "2027-01-02", rank: 1, state: "live" },
    { from: "2027-01-03", to: "2027-01-03", rank: 2, state: "live" },
    { from: "2027-01-05", to: "2027-01-05", rank: 2, state: "live" },
    { from: "2027-01-06", to: "2027-01-07", rank: 1, state: "released" },
  ]);
});

test("the history says what changed, without copying private notes", () => {
  const before = { title: "A", client_id: null, client: null, starts_on: null, ends_on: null, location: "", call_time: "", usage_media: "", usage_territory: "", usage_length: "", notes: "", sheet_notes: "" };
  assert.equal(changesText(before, before), "");
  const text = changesText(before, { ...before, title: "B", client_id: "c", client: "Acme", starts_on: "2027-01-03", ends_on: "2027-01-03", notes: "She was late" });
  assert.equal(text, "Name: A → B\nClient: none → Acme\nDates: No dates yet → 3 Jan 2027\nPrivate notes changed");
});

test("the calendar file", () => {
  const entry = { id: "1", title: "Spring; beach, day", status: "option", starts_on: "2027-02-27", ends_on: "2027-02-28", client: "Acme", location: "Pier\nBrighton", call_time: "07:30", models: "É".repeat(60) };
  const file = bookingsCalendar([entry, { ...entry, id: "2", status: "confirmed", ends_on: null }, { ...entry, id: "3", starts_on: null }], new Date("2027-01-01T10:00:00Z"));
  assert.equal(file.match(/BEGIN:VEVENT/g).length, 2);
  assert.ok(file.split("\r\n").every((line) => Buffer.byteLength(line) <= 75));
  const lines = file.replaceAll("\r\n ", "").split("\r\n");
  for (const line of ["DTSTAMP:20270101T100000Z", "DTSTART;VALUE=DATE:20270227", "DTEND;VALUE=DATE:20270301", "DTEND;VALUE=DATE:20270228", "SUMMARY:Option: Spring\\; beach\\, day", "STATUS:TENTATIVE", "STATUS:CONFIRMED", "LOCATION:Pier\\nBrighton"]) assert.ok(lines.includes(line), line);
});
