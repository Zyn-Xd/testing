// The changes to the database, run in order on an empty one in memory. A mistake here would stop a release.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";

const folder = new URL("../../migrations/", import.meta.url);
const names = readdirSync(folder).sort();
const words = (name) => readFileSync(new URL(name, folder), "utf8");

function built() {
  const db = new DatabaseSync(":memory:");
  for (const name of names) {
    try { db.exec(words(name)); } catch (error) { assert.fail(`${name}: ${error.message}`); }
  }
  return db;
}

test("each has its own number, and says what it is for", () => {
  assert.deepEqual(names.filter((name) => !/^\d{4}_[a-z0-9_]+\.sql$/.test(name)), []);
  const numbers = names.map((name) => name.slice(0, 4));
  assert.deepEqual(numbers.filter((number, i) => numbers.indexOf(number) !== i), [], "two with one number would run in an order nobody chose");
  // Ones from before this rule are left as they are, because an applied change is never edited.
  assert.deepEqual(names.filter((name) => name >= "0090" && !words(name).startsWith("--")), []);
});

test("they build a whole database whose parts all point at something", () => {
  const db = built();
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all().map((row) => row.name);
  assert.ok(tables.length > 70, `${tables.length} tables`);
  for (const table of tables) for (const key of db.prepare(`SELECT "table" AS target, "from" AS source FROM pragma_foreign_key_list(?)`).all(table)) assert.ok(tables.includes(key.target), `${table}.${key.source} points at ${key.target}, which isn't there`);
  for (const { name } of db.prepare("SELECT name FROM sqlite_master WHERE type = 'view'").all()) db.prepare(`SELECT * FROM ${name} LIMIT 1`).all();
});

test("deleting a workspace takes everything in it, whatever is added later", () => {
  const db = built();
  const owned = db.prepare("SELECT m.name FROM sqlite_master m JOIN pragma_table_info(m.name) c WHERE m.type = 'table' AND c.name = 'org_id'").all().map((row) => row.name);
  assert.ok(owned.length > 50, `${owned.length} tables`);
  // Some hang from another table that goes with the workspace, such as a website's pages from the website.
  const goes = (table) => table === "orgs" || db.prepare("SELECT * FROM pragma_foreign_key_list(?)").all(table).some((key) => key.from === "org_id" && key.on_delete === "CASCADE" && goes(key.table));
  const stays = owned.filter((table) => !goes(table));
  assert.deepEqual(stays, []);
});
