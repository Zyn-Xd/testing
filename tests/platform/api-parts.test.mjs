// The list the API and its guide are both made from.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { cursorOf, exampleOf, parts, readCursor, readMoment, scopeKeys, shape } from "../../lib/platform/api/parts.ts";

test("examples have the form of real answers", () => {
  for (const [name, part] of Object.entries(parts)) {
    const example = exampleOf(part, scopeKeys);
    const row = Object.fromEntries(Object.entries(part.fields).map(([key, { kind }]) => [key, example[key] === null ? null : kind === "json" ? JSON.stringify(example[key]) : kind === "time" ? Date.parse(example[key]) : example[key]]));
    assert.deepEqual(shape(part, scopeKeys, row), example, name);
    for (const { note, example: value } of Object.values(part.fields)) assert.ok(note && value !== undefined);
  }
});

test("nothing private is asked for", () => {
  const sql = Object.values(parts).flatMap((part) => Object.entries(part.fields).map(([name, field]) => [name, field.sql]));
  for (const [name, text] of sql) assert.ok(!/notes|token|hash|password|passport|pay_details|iban|sheet|guardian/i.test(text), name);
  assert.deepEqual(sql.filter(([, text]) => /born_on/.test(text)).map(([name]) => name), ["measurements"], "a birthday only decides whether measurements are sent");
  assert.ok(!Object.keys(parts.models.fields).some((name) => /email|phone|born/.test(name)));
  for (const field of Object.values(parts.bookings.fields)) assert.equal(/fee/.test(field.sql), field.money === true);
});

test("cursors and moments are read strictly", () => {
  assert.deepEqual(readCursor(cursorOf(1_790_000_000_000, "ab-1")), { at: 1_790_000_000_000, id: "ab-1" });
  for (const bad of ["", ".", "x", "1.' OR 1=1", "zzzzzzzzzzzzzzz.a", "1."]) assert.equal(readCursor(bad), null, bad);
  assert.equal(readMoment("2026-05-14"), Date.UTC(2026, 4, 14));
  assert.equal(readMoment("2026-05-14T10:00:00+01:00"), Date.UTC(2026, 4, 14, 9));
  for (const bad of ["", "yesterday", "2026-02-30", "2026-02-30T10:00:00Z", "2026-05-14T10:00:00", "1"]) assert.equal(readMoment(bad), null, bad);
});

test("every kind of private link says what it gives away", () => {
  const read = (file) => readFileSync(new URL(`../../lib/platform/${file}`, import.meta.url), "utf8");
  const words = read("api/open.ts");
  const kinds = [...read("team/links.ts").matchAll(/\{ what: "([^"]+)"/g)].map((found) => found[1]);
  assert.ok(kinds.length >= 7);
  for (const kind of kinds) assert.ok(words.includes(`"${kind}": "`), kind);
});
