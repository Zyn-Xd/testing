import { env, type Statement } from "../server/env";
import { Refuse } from "../server/http";
import { getCore } from "./core";
import { logged } from "./orgs";
import { mustHaveChanged, save } from "./team/save";
import type { Member } from "./types";

/*
 * Deleting someone's record for good, for when they ask for their data to be erased. The password is checked before this.
 * What hangs off the record goes with it through the database's own rules. The statements here deal with the places a name was written down.
 * Kept on purpose, and said on screen: issued invoices, payments to models and signed contracts, which a business has to be able to show.
 */

const GONE = { models: "An erased model", clients: "An erased client" } as const;

/** Takes the name out of the workspace's history but leaves the line, so what the team did can still be followed. */
const forget = (orgId: string, table: keyof typeof GONE, id: string) =>
  env.DB.prepare("UPDATE activity SET subject = ?, subject_id = NULL WHERE org_id = ? AND subject_id = ?").bind(GONE[table], orgId, id);

async function erase(member: Member, table: keyof typeof GONE, id: string, first: Statement[]) {
  await save([
    ...first,
    forget(member.org.id, table, id),
    env.DB.prepare(`DELETE FROM ${table} WHERE id = ? AND org_id = ? AND status = 'archived'`).bind(id, member.org.id),
    mustHaveChanged(),
    logged(member, table === "models" ? "erased a model for good" : "erased a client for good", ""),
  ]);
}

export async function eraseModel(member: Member, id: string) {
  const orgId = member.org.id;
  const model = await getCore("models", orgId, id);
  if (model.status !== "archived") throw new Refuse(409, "Archive this model first.");
  const owed = await env.DB.prepare(
    "SELECT coalesce((SELECT sum(share) FROM money_earnings WHERE org_id = ?1 AND model_id = ?2), 0) - coalesce((SELECT sum(amount) FROM money_payouts WHERE org_id = ?1 AND model_id = ?2), 0) - coalesce((SELECT sum(amount) FROM money_charges WHERE org_id = ?1 AND model_id = ?2), 0) AS owed",
  ).bind(orgId, id).first<{ owed: number }>();
  if (owed && owed.owed > 0) throw new Refuse(409, "Money is still owed to this model. Record paying them first.");
  if (owed && owed.owed < 0) throw new Refuse(409, "This model has had more than they earned. Settle that first: delete the advance or cost once they’ve paid it back.");
  if (await env.DB.prepare("SELECT 1 AS found FROM model_claims WHERE org_id = ? AND model_id = ? AND state = 'agreed' LIMIT 1").bind(orgId, id).first()) throw new Refuse(409, "You agreed to pay back a cost of this model. Mark it as paid back first.");
  if (await env.DB.prepare("SELECT 1 AS found FROM mother_earnings WHERE org_id = ? AND model_id = ? LIMIT 1").bind(orgId, id).first()) throw new Refuse(409, "Another agency has a share of this model’s work, and erasing them would change its accounts. Keep them archived instead.");
  await erase(member, "models", id, [
    // A booking's history names the model at the start of a line.
    env.DB.prepare(
      `UPDATE booking_history SET detail = ?3 || substr(detail, length(?4) + 1) WHERE org_id = ?1 AND (detail = ?4 OR substr(detail, 1, length(?4) + 1) = ?4 || ',')
       AND (job_id IN (SELECT job_id FROM job_models WHERE org_id = ?1 AND model_id = ?2) OR job_id IN (SELECT job_id FROM booking_options WHERE org_id = ?1 AND model_id = ?2))`,
    ).bind(orgId, id, GONE.models, model.name),
    env.DB.prepare("DELETE FROM team_notices WHERE org_id = ?1 AND announcement_id IS NULL AND (path = 'models/' || ?2 OR substr(text, 1, length(?3) + 1) = ?3 || ' ')").bind(orgId, id, model.name),
    env.DB.prepare("DELETE FROM team_notices WHERE org_id = ?1 AND path IN (SELECT 'inbox/' || id FROM talks WHERE org_id = ?1 AND model_id = ?2)").bind(orgId, id),
    env.DB.prepare("DELETE FROM team_notices WHERE org_id = ? AND path = 'training/models/' || ?").bind(orgId, id),
    env.DB.prepare("DELETE FROM package_answers WHERE org_id = ? AND model_id = ?").bind(orgId, id),
    env.DB.prepare("DELETE FROM applications WHERE org_id = ? AND model_id = ?").bind(orgId, id),
  ]);
}

export async function eraseClient(member: Member, id: string) {
  const orgId = member.org.id;
  const client = await getCore("clients", orgId, id);
  if (client.status !== "archived") throw new Refuse(409, "Archive this client first.");
  // Clients merged into this one are the same people, so they go too.
  const same = "(SELECT ?2 UNION SELECT from_id FROM client_merges WHERE org_id = ?1 AND into_id = ?2)";
  const [merged, unpaid] = await Promise.all([
    env.DB.prepare("SELECT 1 AS found FROM client_merges WHERE from_id = ? AND org_id = ?").bind(id, orgId).first(),
    env.DB.prepare(`SELECT 1 AS found FROM money_invoices WHERE org_id = ?1 AND state = 'issued' AND balance <> 0 AND client_id IN ${same} LIMIT 1`).bind(orgId, id).first(),
  ]);
  if (merged) throw new Refuse(409, "This client was merged into another one. Erase that one instead.");
  if (unpaid) throw new Refuse(409, "An invoice for this client isn’t settled. Record the payment, credit it or void it first.");
  await erase(member, "clients", id, [
    env.DB.prepare(`UPDATE activity SET subject = ?3, subject_id = NULL WHERE org_id = ?1 AND subject_id IN ${same}`).bind(orgId, id, GONE.clients),
    env.DB.prepare("DELETE FROM team_notices WHERE org_id = ?1 AND path IN ('clients/' || ?2, 'clients/asks?client=' || ?2)").bind(orgId, id),
    env.DB.prepare("DELETE FROM team_notices WHERE org_id = ?1 AND path IN (SELECT 'inbox/' || id FROM talks WHERE org_id = ?1 AND client_id = ?2)").bind(orgId, id),
    env.DB.prepare(`DELETE FROM site_messages WHERE org_id = ?1 AND id IN (SELECT message_id FROM site_enquiries WHERE org_id = ?1 AND client_id IN ${same})`).bind(orgId, id),
    env.DB.prepare(`UPDATE activity SET action = 'merged a client into' WHERE org_id = ?1 AND subject_id IS NULL AND subject = ?3 AND action LIKE 'merged % into' AND ?2 = ?2`).bind(orgId, id, GONE.clients),
    env.DB.prepare("DELETE FROM clients WHERE org_id = ?1 AND id IN (SELECT from_id FROM client_merges WHERE org_id = ?1 AND into_id = ?2)").bind(orgId, id),
  ]);
}
