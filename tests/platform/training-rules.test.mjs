import assert from "node:assert/strict";
import { test } from "node:test";
import { asAsked, itemsOf, levelsOf, mark, reachOf, webAddress } from "../../lib/platform/training/rules.ts";
import { starterGuide, starterKeys } from "../../lib/platform/training/starters.ts";

test("lists are read one item to a line", () => {
  assert.deepEqual(itemsOf("- One\n\n• Two\n3) Three\nOne\n  "), ["One", "Two", "Three"]);
});

test("only ordinary web addresses are allowed", () => {
  assert.equal(webAddress("example.com/page"), "https://example.com/page");
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "https://me:secret@example.com", "http://localhost", "two words.com"]) assert.equal(webAddress(bad), null, bad);
});

test("a question counts when exactly the right answers are ticked", () => {
  const answers = [["a", 1], ["b", 1], ["c", 0]].map(([id, is_right]) => ({ id, body: id, is_right, why: "" }));
  const question = { id: "q", ask: "?", several: 1, why: "Because", answers };
  assert.deepEqual([["a", "b"], ["a"], ["a", "b", "c"], []].map((ticked) => mark([question], ticked).right), [1, 0, 0, 0]);
  assert.ok(!/is_right|Because|why/.test(JSON.stringify(asAsked(question))));
});

test("finishing stays, whatever is changed later", () => {
  const reach = { finish_by: "2027-01-10", finished_at: null, lessons: 2, read: 0, changed: 0 };
  assert.equal(reachOf(reach, "2027-01-10"), "new");
  assert.equal(reachOf(reach, "2027-01-11"), "late");
  assert.equal(reachOf({ ...reach, read: 1 }, "2027-01-01"), "started");
  assert.equal(reachOf({ ...reach, read: 2, finished_at: 1 }, "2028-01-01"), "finished");
  assert.equal(reachOf({ ...reach, read: 2, finished_at: 1, changed: 1 }, "2028-01-01"), "changed");
  assert.equal(reachOf({ ...reach, read: 2, lessons: 3, finished_at: 1 }, "2028-01-01"), "changed");
});

test("levels show the newest, with what came before", () => {
  const row = (id, area, name, level, set_on) => ({ id, area, name, level, set_on });
  const [runway, french] = levelsOf([row("1", "language", "French", 1, "2026-01-01"), row("2", "runway", "", 2, "2026-01-01"), row("3", "language", "french", 3, "2026-05-01")]);
  assert.equal(runway.now.level, 2);
  assert.deepEqual([french.now.level, french.before.map((one) => one.level)], [3, [1]]);
});

test("every starter guide could have been typed in by hand", () => {
  assert.equal(starterKeys.length, 8);
  for (const key of starterKeys) {
    const guide = starterGuide(key);
    assert.ok(guide.title.length <= 120 && guide.summary.length <= 400, key);
    for (const lesson of guide.lessons) {
      assert.ok(lesson.blocks.length, `${key}: ${lesson.title}`);
      for (const { ask, why, several, answers } of lesson.questions) {
        const right = answers.filter((answer) => answer.right).length;
        assert.ok(why && answers.length >= 2 && answers.length <= 6 && right >= 1 && (several || right === 1), ask);
      }
    }
  }
});
