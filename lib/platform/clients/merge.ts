import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { logged } from "../orgs";
import type { Member } from "../types";
import type { Client } from "./types";

/**
 * Moves everything from one client to another in one batch, so it all happens or none of it does.
 * The first statement fails if either client has been merged meanwhile, which cancels the rest.
 * The merged client stays, archived, with a line in client_merges saying where it went.
 * A module that keeps its own client_id adds its UPDATE to `moved` below. See docs/platform/clients.md.
 */
export async function mergeClients(member: Member, keep: Client, from: Client) {
  const orgId = member.org.id;
  const run = (sql: string) => env.DB.prepare(sql).bind(keep.id, from.id, orgId);
  const moved = [
    run("UPDATE client_contacts SET client_id = ?1 WHERE client_id = ?2 AND org_id = ?3"),
    run("UPDATE client_log SET client_id = ?1 WHERE client_id = ?2 AND org_id = ?3"),
    run("UPDATE client_tasks SET client_id = ?1 WHERE client_id = ?2 AND org_id = ?3"),
    ...["jobs", "castings", "packages", "money_expenses", "contract_documents", "site_enquiries", "files", "comments", "client_asks", "talks", "own_reports"].map((table) => run(`UPDATE ${table} SET client_id = ?1 WHERE client_id = ?2 AND org_id = ?3`)),
    // Issued invoices and quotes never change, so reports and statements find their client through client_merges.
    run("UPDATE money_documents SET client_id = ?1 WHERE client_id = ?2 AND org_id = ?3 AND state = 'draft'"),
    // Notices name the client in their address, which is also how they're found when a client is erased.
    run("UPDATE team_notices SET path = replace(path, ?2, ?1) WHERE org_id = ?3 AND path IN ('clients/' || ?2, 'clients/asks?client=' || ?2)"),
    // Nobody can have two accounts for one client, so a second one goes.
    run("INSERT OR IGNORE INTO client_accounts (org_id, client_id, user_id, money, invited_as, created_at, seen_at) SELECT org_id, ?1, user_id, money, invited_as, created_at, seen_at FROM client_accounts WHERE client_id = ?2 AND org_id = ?3"),
    env.DB.prepare("DELETE FROM client_accounts WHERE client_id = ? AND org_id = ?").bind(from.id, orgId),
    env.DB.prepare("DELETE FROM client_invites WHERE client_id = ? AND org_id = ?").bind(from.id, orgId),
    run("UPDATE client_merges SET into_id = ?1 WHERE into_id = ?2 AND org_id = ?3"),
  ];
  try {
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO client_merges (from_id, into_id, org_id, user_id, created_at) VALUES (
          (SELECT id FROM clients WHERE id = ?2 AND org_id = ?3),
          (SELECT id FROM clients WHERE id = ?1 AND org_id = ?3 AND id NOT IN (SELECT from_id FROM client_merges WHERE org_id = ?3)), ?3, ?4, ?5)`,
      ).bind(keep.id, from.id, orgId, member.user.id, Date.now()),
      // Only one main contact is allowed, so the kept client's stays.
      run("UPDATE client_contacts SET main = 0 WHERE client_id = ?2 AND org_id = ?3 AND EXISTS (SELECT 1 FROM client_contacts WHERE client_id = ?1 AND org_id = ?3 AND main = 1)"),
      ...moved,
      run("INSERT OR IGNORE INTO client_tags (client_id, org_id, tag) SELECT ?1, org_id, tag FROM client_tags WHERE client_id = ?2 AND org_id = ?3"),
      env.DB.prepare("DELETE FROM client_apart WHERE org_id = ?2 AND (one_id = ?1 OR two_id = ?1)").bind(from.id, orgId),
      env.DB.prepare("DELETE FROM client_tags WHERE client_id = ? AND org_id = ?").bind(from.id, orgId),
      // Blanks are filled from the merged client. Where both have something, the kept client's stays.
      run("UPDATE clients SET email = CASE WHEN email = '' THEN (SELECT email FROM clients WHERE id = ?2 AND org_id = ?3) ELSE email END WHERE id = ?1 AND org_id = ?3"),
      env.DB.prepare("INSERT OR IGNORE INTO client_details (client_id, org_id) VALUES (?, ?)").bind(keep.id, orgId),
      run(
        `UPDATE client_details AS k SET type = CASE WHEN k.type = 'other' THEN f.type ELSE k.type END, website = CASE WHEN k.website = '' THEN f.website ELSE k.website END,
          phone = CASE WHEN k.phone = '' THEN f.phone ELSE k.phone END, source = CASE WHEN k.source = '' THEN f.source ELSE k.source END, notes = CASE WHEN k.notes = '' THEN f.notes ELSE k.notes END
        FROM client_details AS f WHERE k.client_id = ?1 AND k.org_id = ?3 AND f.client_id = ?2 AND f.org_id = ?3`,
      ),
      env.DB.prepare("INSERT OR IGNORE INTO client_billing (client_id, org_id) VALUES (?, ?)").bind(keep.id, orgId),
      run(
        `UPDATE client_billing AS k SET address = CASE WHEN k.address = '' THEN f.address ELSE k.address END, tax_number = CASE WHEN k.tax_number = '' THEN f.tax_number ELSE k.tax_number END, terms_days = coalesce(k.terms_days, f.terms_days)
        FROM client_billing AS f WHERE k.client_id = ?1 AND k.org_id = ?3 AND f.client_id = ?2 AND f.org_id = ?3`,
      ),
      // Being on stop carries over from either. A limit does too, unless the kept client has one.
      run("INSERT INTO client_credit (client_id, org_id, credit_limit, on_stop, reason, updated_at) SELECT ?1, org_id, credit_limit, on_stop, reason, updated_at FROM client_credit WHERE client_id = ?2 AND org_id = ?3 ON CONFLICT (client_id) DO UPDATE SET credit_limit = coalesce(credit_limit, excluded.credit_limit), reason = CASE on_stop WHEN 1 THEN reason ELSE excluded.reason END, on_stop = max(on_stop, excluded.on_stop)"),
      env.DB.prepare("DELETE FROM client_credit WHERE client_id = ? AND org_id = ?").bind(from.id, orgId),
      env.DB.prepare("UPDATE clients SET status = CASE WHEN id = ?2 THEN 'archived' ELSE status END, updated_at = ?4 WHERE id IN (?1, ?2) AND org_id = ?3").bind(keep.id, from.id, orgId, Date.now()),
      logged(member, `merged ${from.name} into`, keep.name, keep.id),
    ]);
  } catch (error) {
    if (/constraint/i.test(String(error))) throw new Refuse(409, "One of these clients has just been merged. Reload the page and look again.");
    throw error;
  }
}
