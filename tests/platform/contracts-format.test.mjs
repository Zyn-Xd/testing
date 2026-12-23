import assert from "node:assert/strict";
import { test } from "node:test";
import { addDays, dayText, todayIn } from "../../lib/platform/contracts/dates.ts";
import { badBlanks, blanksIn, cleanText, emptyBlanks, fillText, finalText, hasFees, isFeeBlank, mentionsMoney, readText } from "../../lib/platform/contracts/format.ts";
import { starters } from "../../lib/platform/contracts/starters.ts";

const text = (words, bold = false) => ({ kind: "text", text: words, bold });

test("headings, paragraphs, lists and bold", () => {
  assert.deepEqual(readText("# One\n## Two\nA **b** c\nnext\n\nNew\n- x\n- y\n3. z"), [
    { kind: "heading", level: 1, parts: [text("One")] },
    { kind: "heading", level: 2, parts: [text("Two")] },
    { kind: "paragraph", lines: [[text("A "), text("b", true), text(" c")], [text("next")]] },
    { kind: "paragraph", lines: [[text("New")]] },
    { kind: "list", numbered: false, start: 1, items: [[text("x")], [text("y")]] },
    { kind: "list", numbered: true, start: 3, items: [[text("z")]] },
  ]);
});

test("odd text stays text", () => {
  assert.deepEqual(readText("<b>x</b> **open"), [{ kind: "paragraph", lines: [[text("<b>x</b> **open")]] }]);
  assert.deepEqual(readText("\\# no \\{x\\} \\**"), [{ kind: "paragraph", lines: [[text("# no {x} **")]] }]);
  assert.deepEqual(readText("#no\n-no"), [{ kind: "paragraph", lines: [[text("#no")], [text("-no")]] }]);
  assert.deepEqual(readText("  \n\n"), []);
});

test("blanks are found once and bad ones are named", () => {
  assert.deepEqual(blanksIn("{a} {b_2} {a} \\{c} {D}"), ["a", "b_2"]);
  assert.deepEqual(emptyBlanks("{a} {constructor}", { a: "1" }), ["constructor"]);
  assert.deepEqual(badBlanks("{ok} {Client Name} {x"), ["{Client Name}", "{x"]);
  assert.deepEqual(badBlanks("{ok} \\{fine\\}"), []);
});

test("a value can't change the layout or add a blank", () => {
  for (const value of ["**Bold** & Co", "# Heading", "- item", "1. item", "{other}", "back\\slash", "a*b", "$& $1"]) {
    assert.deepEqual(readText(fillText("{a}", { a: value })), [{ kind: "paragraph", lines: [[text(value)]] }], value);
  }
  assert.equal(finalText("A # title", "Hi {a} {b}", { a: "x" }), "# A \\# title\n\nHi x {b}\n");
});

test("hidden characters go", () => assert.equal(cleanText("a\u202eb\u200b\r\nc\td\u0000"), "ab\nc d"));

test("fee blanks are told by their name", () => {
  assert.deepEqual(["model_fee", "day_rate", "deposit", "coffee", "generated", "place"].map(isFeeBlank), [true, true, true, false, false, false]);
  assert.equal(hasFees("{fee}", {}), false);
  assert.equal(hasFees("{fee}", { fee: "£1" }), true);
  assert.deepEqual(["costs £5", "20 euros", "page 20", "$ sign"].map(mentionsMoney), [true, true, false, false]);
});

test("a very long line is read quickly", () => {
  const start = performance.now();
  readText("**{a}\\*".repeat(20_000));
  badBlanks("{".repeat(50_000));
  assert.ok(performance.now() - start < 1000);
});

test("our starting texts are well formed", () => {
  for (const { name, body } of starters) {
    assert.deepEqual(badBlanks(body), [], name);
    assert.ok(blanksIn(body).length > 2, name);
    assert.ok(!mentionsMoney(body), name);
  }
});

test("days follow the workspace's time zone", () => {
  const at = Date.UTC(2026, 11, 31, 23, 30);
  assert.deepEqual(["Europe/London", "Europe/Paris", "America/New_York"].map((zone) => todayIn(zone, at)), ["2026-12-31", "2027-01-01", "2026-12-31"]);
  assert.equal(addDays("2027-02-27", 2), "2027-03-01");
  assert.equal(dayText("2027-03-01"), "1 March 2027");
});
