// Brings a Turso database up to date with migrations/. Vercel runs it before each build; it is safe to run again.
import { readdir, readFile } from "node:fs/promises";
import { createClient } from "@libsql/client";

const url = process.env.TURSO_DATABASE_URL;
if (!url) {
  console.error("TURSO_DATABASE_URL isn't set. In Vercel, open Storage, add a Turso database and connect it to this project.");
  process.exit(1);
}
const db = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
await db.execute("CREATE TABLE IF NOT EXISTS applied_migrations (name TEXT PRIMARY KEY, at INTEGER NOT NULL)");
const done = new Set((await db.execute("SELECT name FROM applied_migrations")).rows.map((row) => row.name));
const folder = new URL("../migrations/", import.meta.url);
for (const name of (await readdir(folder)).filter((file) => /^\d{4}_\w+\.sql$/.test(file)).sort()) {
  if (done.has(name)) continue;
  // One transaction, so a migration that fails leaves nothing behind.
  await db.executeMultiple(`BEGIN;\n${await readFile(new URL(name, folder), "utf8")}\n;INSERT INTO applied_migrations (name, at) VALUES ('${name}', ${Date.now()});\nCOMMIT;`);
  console.log(`Applied ${name}`);
}
// Deleting a workspace relies on this to delete everything in it.
const [{ foreign_keys }] = (await db.execute("PRAGMA foreign_keys")).rows;
if (Number(foreign_keys) !== 1) {
  console.error("This database doesn't enforce links between tables, so deleting things would leave parts behind. Stopping.");
  process.exit(1);
}
console.log("The database is up to date.");
db.close();
