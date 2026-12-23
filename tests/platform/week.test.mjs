import assert from "node:assert/strict";
import { test } from "node:test";
import { daysFrom, placeWeek } from "../../lib/platform/week.ts";

const days = daysFrom("2026-12-29", 7);
const job = (id, starts_on, ends_on = null, status = "confirmed") => ({ id, title: id, client: null, status, starts_on, ends_on, model_id: "m" });
const place = (...jobs) => placeWeek(jobs, days).map(({ id, from, length, lane, clash }) => [id, from, length, lane, clash]);

test("days run over the new year", () => assert.deepEqual([days[0], days[3], days[6]], ["2026-12-29", "2027-01-01", "2027-01-04"]));
test("jobs are cut to the week", () => assert.deepEqual(place(job("a", "2026-12-20", "2026-12-30"), job("b", "2027-01-04", "2027-02-01"), job("c", "2027-01-05")), [["a", 0, 2, 0, false], ["b", 6, 1, 0, false]]));
test("neighbouring days share a lane, shared days don't", () => assert.deepEqual(place(job("a", "2026-12-29"), job("b", "2026-12-30")), [["a", 0, 1, 0, false], ["b", 1, 1, 0, false]]));
test("two confirmed jobs on a day clash, an option doesn't", () => {
  assert.deepEqual(place(job("a", "2026-12-29", "2026-12-31"), job("b", "2026-12-31")), [["a", 0, 3, 0, true], ["b", 2, 1, 1, true]]);
  assert.deepEqual(place(job("a", "2026-12-29"), job("b", "2026-12-29", null, "option")).map((b) => b[4]), [false, false]);
});
