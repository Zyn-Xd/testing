// The checks every form goes through before anything is saved.
import assert from "node:assert/strict";
import { test } from "node:test";
import "./site-code.mjs";

const { day, email, items, object, oneOf, text, whole } = await import("../../lib/platform/input.ts");
const refused = (action, words) => assert.throws(action, (error) => (error.status === 400 && words.test(error.message)) || assert.fail(`${error.status} ${error.message}`));

test("text is trimmed, limited, and can be left out only when that's allowed", () => {
  assert.equal(text("  Ada  ", "The name", 3), "Ada");
  assert.equal(text(undefined, "The note", 5, false), "");
  for (const empty of ["", "   ", null, 7, ["Ada"], { toString: () => "Ada" }]) refused(() => text(empty, "The name", 9), /^The name is empty/);
  refused(() => text("four", "The name", 3), /under 3 characters/);
});

test("an email address is lower case and can't break out of a header or a link", () => {
  assert.equal(email(" Ada@Example.COM "), "ada@example.com");
  assert.equal(email("", "The email", false), "");
  for (const bad of ["ada", "ada@example", "a b@example.com", "<ada@example.com>", "ada@example.com,bea@example.com", "ada@example.com\nBcc: x@example.com", 'a"b@example.com']) refused(() => email(bad), /doesn’t look right/);
  refused(() => email(`${"a".repeat(200)}@example.com`), /too long/);
});

test("a choice has to be one that was offered", () => {
  assert.equal(oneOf("b", ["a", "b"], "The letter"), "b");
  for (const bad of ["c", "", undefined, "constructor", ["a"]]) refused(() => oneOf(bad, ["a", "b"], "The letter"), /isn’t one of the choices/);
});

test("whole numbers aren't guessed from text", () => {
  assert.deepEqual([whole(0, "It", 0, 5), whole(5, "It", 0, 5)], [0, 5]);
  for (const bad of ["3", 2.5, -1, 6, NaN, Infinity, null, 2 ** 60]) refused(() => whole(bad, "It", 0, 5), /from 0 to 5/);
});

test("a day has to exist", () => {
  assert.equal(day("2028-02-29", "The day"), "2028-02-29");
  assert.deepEqual([day("", "The day", false), day(null, "The day", false)], [null, null]);
  for (const bad of ["2027-02-29", "2027-13-01", "01/02/2027", "2027-1-1", "", null, 20270101]) refused(() => day(bad, "The day"), /isn’t a date/);
  refused(() => day("soon", "The day", false), /isn’t a date/);
});

test("lists have a limit, and anything that isn't a record is an empty one", () => {
  assert.deepEqual(items([1, 2], "tags", 2), [1, 2]);
  for (const bad of [[1, 2, 3], "ab", undefined, { length: 1 }]) refused(() => items(bad, "tags", 2), /up to 2 tags/);
  assert.deepEqual([object(null), object([1]), object("x"), object({ a: 1 })], [{}, {}, {}, { a: 1 }]);
});
