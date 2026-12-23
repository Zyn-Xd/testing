// Checks the private page's sums and files. Needs no server: npm run test:unit
import assert from "node:assert/strict";
import { test } from "node:test";
import { fold, jobsCalendar } from "../lib/admin/calendar.ts";
import { bookingsCsv, cell } from "../lib/admin/csv.ts";
import { overview } from "../lib/admin/overview.ts";
import { replyLink, replyNames } from "../lib/admin/replies.ts";
import { search, sorted } from "../lib/admin/search.ts";

const now = Date.parse("2027-03-01T12:00:00Z");
const make = (id, status, data = {}, daysAgo = 1) => ({ id, status, at: now - daysAgo * 86_400_000, data: { job: "Editorial", uses: "", date: "", place: "", length: "", budget: "", name: `Client ${id}`, company: "", email: "a@example.com", message: "Hello", pictures: "", lang: "en", ...data } });
const record = (part) => ({ fee: 0, paid: false, call: "", notes: "", todo: [], ...part });

test("spreadsheet cells can't run as formulas", () => {
  for (const text of ["=1+1", "+1", "-1", "@SUM(A1)", "  =1", "\t=1"]) assert.ok(cell(text).startsWith("'"), text);
  assert.equal(cell('say "hi", ok'), '"say ""hi"", ok"');
  assert.equal(cell(-5), "-5");
});

test("spreadsheet has one row per request", () => {
  const rows = bookingsCsv([make(1, "booked"), make(2, "new")], { 1: record({ fee: 300 }) }).trimEnd().split("\r\n");
  assert.equal(rows.length, 3);
  assert.ok(rows[1].includes(",300,no,"));
});

test("overview adds up", () => {
  const list = [make(1, "new", {}, 2), make(2, "new", {}, 5), make(3, "booked", { date: "2027-03-01" }), make(4, "booked", { date: "2027-02-01" }, 60), make(5, "booked", { date: "2027-02-02" }), make(6, "declined", { job: "" })];
  const facts = overview(list, { 3: record({ fee: 100 }), 4: record({ fee: 200 }), 5: record({ fee: 50, paid: true }), 6: record({ fee: 999 }) }, "2027-03-01", now);
  assert.deepEqual(facts.waiting.map((b) => b.id), [2, 1]);
  assert.deepEqual(facts.upcoming.map((b) => b.id), [3]);
  assert.deepEqual(facts.unpaid.map((b) => b.id), [4]);
  assert.deepEqual([facts.agreed, facts.paid, facts.bookedShare, facts.recent], [350, 50, 50, 5]);
  assert.deepEqual(facts.kinds, [{ job: "Editorial", count: 5 }, { job: "Not said", count: 1 }]);
  assert.equal(overview([], {}, "2027-03-01", now).bookedShare, null);
});

test("search ignores accents and reads notes", () => {
  const list = [make(1, "new", { name: "Zoë Müller" }), make(2, "new", { place: "Paris" })];
  assert.deepEqual(search(list, {}, "zoe MULLER").map((b) => b.id), [1]);
  assert.deepEqual(search(list, { 2: record({ notes: "bring boots" }) }, "paris boots").map((b) => b.id), [2]);
  assert.equal(search(list, {}, "  ").length, 2);
  assert.deepEqual(sorted([make(1, "new"), make(2, "new", { date: "2027-05-01" })], "Job date").map((b) => b.id), [2, 1]);
});

test("calendar has booked jobs only, over the month's end", () => {
  const text = jobsCalendar([make(1, "booked", { date: "2027-03-31", place: "Studio 1, London", message: "a\nEND:VEVENT" }), make(2, "new", { date: "2027-04-02" })], {}, new Date(now));
  assert.equal(text.match(/BEGIN:VEVENT/g).length, 1);
  assert.equal(text.match(/^END:VEVENT/gm).length, 1);
  assert.ok(text.includes("DTSTART;VALUE=DATE:20270331\r\nDTEND;VALUE=DATE:20270401"));
  assert.ok(text.includes("LOCATION:Studio 1\\, London"));
  assert.ok(text.includes("DTSTAMP:20270301T120000Z"));
});

test("long calendar lines fold at 75 bytes and lose nothing", () => {
  const line = "é".repeat(200);
  const folded = fold(line);
  assert.ok(folded.split("\r\n").every((part) => new TextEncoder().encode(part).length <= 75));
  assert.equal(folded.replaceAll("\r\n ", ""), line);
});

test("replies use the client's language and can't add mail fields", () => {
  for (const lang of ["en", "fr"]) {
    for (const name of replyNames) {
      const { request } = { request: make(1, "new", { lang, name: "A&bcc=x@example.com" }).data };
      const link = new URL(replyLink(name, { request, day: "", me: "Remi" }));
      assert.deepEqual([...link.searchParams.keys()], ["subject", "body"]);
      assert.ok(link.searchParams.get("body").startsWith(lang === "fr" ? "Bonjour" : "Hi"));
    }
  }
});
