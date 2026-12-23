import assert from "node:assert/strict";
import { test } from "node:test";
import { canBook, canMove, dayIn, linkState, makeTimes, nextStages, nextStatuses, readTime, stages, timeText } from "../../lib/platform/castings/rules.ts";

test("stages follow the order of a casting", () => {
  assert.equal(canMove("open", "suggested", "sent"), true);
  assert.equal(canMove("open", "suggested", "chosen"), false);
  assert.equal(canMove("open", "callback", "chosen"), true);
  assert.equal(canMove("open", "passed", "chosen"), false);
  for (const stage of stages) {
    assert.equal(canMove("open", stage, stage), false);
    assert.equal(nextStages("open", stage).length > 0, true, `${stage} is a dead end`);
    if (stage !== "passed") assert.equal(canMove("open", stage, "passed"), true);
  }
});
test("drafts and closed castings hold people still", () => {
  assert.deepEqual(nextStages("draft", "suggested"), ["passed"]);
  assert.deepEqual(nextStages("draft", "passed"), ["suggested"]);
  for (const stage of stages) assert.deepEqual(nextStages("closed", stage), []);
});
test("a booked casting stays closed", () => {
  assert.deepEqual([nextStatuses("draft", false), nextStatuses("open", false), nextStatuses("closed", false), nextStatuses("closed", true)], [["open"], ["closed"], ["open"], []]);
  assert.deepEqual([canBook("open", false, 1), canBook("closed", false, 1), canBook("draft", false, 1), canBook("open", true, 1), canBook("open", false, 0)], [true, true, false, false, false]);
});
test("times", () => {
  assert.deepEqual(["00:00", "09:30", "23:59", "24:00", "9:30", "", null].map(readTime), [0, 570, 1439, null, null, null, null]);
  assert.equal(timeText(570), "09:30");
  assert.deepEqual(makeTimes(570, 15, 2), [{ starts: 570, ends: 585 }, { starts: 585, ends: 600 }]);
  assert.equal(makeTimes(1430, 10, 1).length, 1);
  assert.equal(makeTimes(1430, 11, 1), null);
});
test("links end at their time", () => {
  assert.equal(linkState({ expires_at: 100, cancelled_at: null }, 99), "live");
  assert.equal(linkState({ expires_at: 100, cancelled_at: null }, 100), "ended");
  assert.equal(linkState({ expires_at: 100, cancelled_at: 1 }, 50), "cancelled");
  assert.equal(dayIn("Asia/Tokyo", Date.parse("2027-01-01T20:00:00Z")), "2027-01-02");
});
