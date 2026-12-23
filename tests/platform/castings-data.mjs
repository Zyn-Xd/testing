// Puts shared records straight into this computer's test database, so these tests don't lean on the models and clients modules.
import { randomUUID } from "node:crypto";
import { readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const folder = new URL("../../.cloudflare/state/v3/d1/miniflare-D1DatabaseObject/", import.meta.url);
const file = readdirSync(folder).find((name) => name.endsWith(".sqlite") && name !== "metadata.sqlite");
/** Runs SQL with a fresh connection, waiting if the site is busy writing. */
export function sql(text, ...values) {
  const db = new DatabaseSync(new URL(file, folder), { timeout: 10_000 });
  try {
    return db.prepare(text).all(...values);
  } finally {
    db.close();
  }
}
export function addShared(table, handle, name, email = "") {
  const id = randomUUID();
  sql(`INSERT INTO ${table} (id, org_id, name, email, created_at, updated_at) SELECT ?, id, ?, ?, 1, 1 FROM orgs WHERE handle = ?`, id, name, email, handle);
  return id;
}
/** Lets someone who already has an account into a workspace. */
export const addMember = (handle, email, role) =>
  sql("INSERT INTO members (org_id, user_id, role, created_at) SELECT o.id, u.id, ?, 1 FROM orgs o, users u WHERE o.handle = ? AND u.email = ?", role, handle, email);

export const brief = (part = {}) => ({ title: "Spring campaign", client_id: null, brief: "Two days outdoors", location: "Leeds", shoot_from: "2027-03-01", shoot_to: "2027-03-02", deadline: "2027-02-01", roles: [{ name: "Lead", wanted: 1, needs: "Can swim" }, { name: "Extra", wanted: 2, needs: "" }], ...part });

/** An open casting with everyone put forward for the first role. */
export async function openCasting(me, models, part) {
  const { data } = await me.call("POST", me.api("castings"), brief(part));
  const at = me.api(`castings/${data.id}`);
  const get = async () => (await me.call("GET", at)).data;
  await me.call("PUT", `${at}/status`, { status: "open" });
  if (models.length) await me.call("POST", `${at}/people`, { role_id: (await get()).roles[0].id, model_ids: models });
  return { id: data.id, at, get };
}
