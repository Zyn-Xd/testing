import assert from "node:assert/strict";
import { test } from "node:test";
import { readCsv, writeCsv } from "../../lib/platform/clients/csv.ts";
import { findGroups, nameKey, siteKey } from "../../lib/platform/clients/match.ts";

const cells = (text) => readCsv(text).map((row) => row.cells);

test("reads quotes, line ends and other separators", () => {
  assert.deepEqual(cells('\ufeffName,Notes\r\n"A, B","said ""hi""\nand left"\r\n\r\nC,'), [["Name", "Notes"], ["A, B", 'said "hi"\nand left'], ["C", ""]]);
  assert.deepEqual(cells("Name;Notes\nA;1,5"), [["Name", "Notes"], ["A", "1,5"]]);
  assert.deepEqual(cells("Name\tNotes\rA\tx"), [["Name", "Notes"], ["A", "x"]]);
  assert.deepEqual(readCsv('Name\n"two\nlines"\nB').map((row) => row.line), [1, 2, 4]);
  assert.equal(readCsv('Name\n"never closed'), null);
  assert.deepEqual(readCsv(""), []);
});

test("formulas are made harmless, and come back unchanged", () => {
  const values = ["=1+1", "+44 20", "-3", "@x", "\t=1", "plain", 'a "b", c', "O'Neil"];
  const file = writeCsv([values]);
  for (const value of file.slice(1).trim().split(",")) assert.doesNotMatch(value, /^"?\s*[=+\-@]/);
  assert.deepEqual(cells(file)[0], values.map((value) => value.trim()));
});

test("websites and names are compared loosely, but not too loosely", () => {
  assert.equal(siteKey("https://www.Vogue.co.uk/about"), "vogue.co.uk");
  assert.notEqual(siteKey("https://instagram.com/one"), siteKey("https://instagram.com/two"));
  assert.equal(siteKey("https://www.instagram.com/One/"), siteKey("https://instagram.com/one"));
  assert.equal(siteKey("https://instagram.com"), "");
  assert.equal(siteKey(""), "");
  assert.equal(nameKey("Café Noir Ltd."), nameKey("cafe  noir"));
  assert.notEqual(nameKey("Marie Claire"), nameKey("Marie Clare"));
  assert.notEqual(nameKey("東京"), nameKey("大阪"));
});

test("groups join through shared details", () => {
  const client = (id, name, email = "", website = "") => ({ id, name, email, website });
  const groups = findGroups([client("a", "One", "x@a.test"), client("b", "Two", "x@a.test", "https://two.test"), client("c", "Three", "", "https://www.two.test"), client("d", "Alone"), client("e", "Four"), client("f", "four ltd")]);
  assert.deepEqual(groups.map((group) => group.clients.map(({ id }) => id)), [["a", "b", "c"], ["e", "f"]]);
  assert.deepEqual(groups.map((group) => group.reasons), [["Same email", "Same website"], ["Same name"]]);
});
