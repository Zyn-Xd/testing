// Empties the test database on this computer. It can't touch the one online.
import { readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const folder = new URL("../.cloudflare/state/v3/d1/miniflare-D1DatabaseObject/", import.meta.url);
for (const name of readdirSync(folder).filter((n) => n.endsWith(".sqlite") && n !== "metadata.sqlite")) {
  const db = new DatabaseSync(new URL(name, folder));
  for (const table of ["job_records", "bookings", "days", "photos", "settings", "sessions", "hits"]) db.exec(`DELETE FROM ${table}`);
  db.close();
}
console.log("Test data cleared.");
