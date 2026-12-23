// Runs one statement on the test database, for what the clients module has no route for, such as roles and bookings.
import { readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

export function sql(text, ...values) {
  const folder = new URL("../../.cloudflare/state/v3/d1/miniflare-D1DatabaseObject/", import.meta.url);
  const db = new DatabaseSync(new URL(readdirSync(folder).find((name) => name.endsWith(".sqlite") && name !== "metadata.sqlite"), folder), { timeout: 10_000 });
  try {
    return db.prepare(text).all(...values);
  } finally {
    db.close();
  }
}
