import { env } from "../../server/env";
import { todayIn } from "../bookings/days";
import { openLinks } from "../team/links";
import { OPEN_INVITE } from "../team/sql";
import type { Org } from "../types";

/** What someone holding each kind of link can see or do. The names are the ones in team/links.ts; a test checks that none is missing. */
export const gives: Record<string, string> = {
  "Call sheet": "One booking’s times, places, models, travel and the contacts you chose to show. No fees or private notes.",
  "Package for a client": "The models and photos in one package. They can answer yes, maybe or no.",
  "Quote or invoice": "One document, with its amounts and your payment details. A quote can be accepted or declined.",
  "Contract to sign": "One contract, which that person can read and sign.",
  "Model’s own page": "One model’s own bookings, options and dates. They can answer jobs and say when they’re away.",
  "Comp card": "One model’s card: photos and measurements.",
  "Bookings in a calendar app": "Everyone’s options and confirmed bookings, with clients, models and places. No fees.",
};
export type OpenKind = { what: string; count: number; gives: string; path: string };

/** Every way in that isn't a member signing in, by kind. The links themselves are listed one by one on Private links. */
export async function whatIsOpen(org: Org): Promise<OpenKind[]> {
  const invited = (table: "model_invites" | "client_invites") => `(SELECT count(*) FROM ${table} i WHERE i.org_id = ?1 AND i.expires_at > unixepoch() * 1000 AND EXISTS (SELECT 1 FROM members b WHERE b.org_id = i.org_id AND b.user_id = i.created_by AND b.role <> 'viewer'))`;
  const [links, counts] = await Promise.all([
    openLinks(org),
    env.DB.prepare(
      `SELECT (SELECT count(*) FROM model_calendars WHERE org_id = ?1 AND expires_on >= ?2) AS diaries, (SELECT count(*) FROM team_invites i WHERE i.org_id = ?1 AND ${OPEN_INVITE}) AS team, ${invited("model_invites")} AS models, ${invited("client_invites")} AS clients,
        (SELECT count(*) FROM model_accounts WHERE org_id = ?1) AS model_accounts, (SELECT count(*) FROM client_accounts WHERE org_id = ?1) AS client_accounts, (SELECT count(*) FROM sites WHERE org_id = ?1 AND live_version IS NOT NULL) AS site`,
    ).bind(org.id, todayIn(org.timezone)).first<Record<"diaries" | "team" | "models" | "clients" | "model_accounts" | "client_accounts" | "site", number>>(),
  ]);
  const by = new Map<string, number>();
  for (const { what } of links) by.set(what, (by.get(what) ?? 0) + 1);
  const n = counts!;
  return [
    ...[...by].map(([what, count]) => ({ what, count, gives: gives[what] ?? "Open one to see what it shows.", path: "team/links" })),
    { what: "Model’s bookings in their calendar app", count: n.diaries, gives: "One model’s own diary. They make and cancel it in their account.", path: "models/accounts" },
    { what: "Accounts for models and parents", count: n.model_accounts, gives: "Their own work, files you showed them and messages. What they earn only if you turned that on.", path: "models/accounts" },
    { what: "Accounts for clients", count: n.client_accounts, gives: "Their own bookings, packages and contracts. Invoices only for the people you chose.", path: "clients" },
    { what: "Invite to the team", count: n.team, gives: "A place in this workspace, with the role on the invite.", path: "team" },
    { what: "Invite for a model or parent", count: n.models, gives: "An account for that model.", path: "models/accounts" },
    { what: "Invite for a client", count: n.clients, gives: "An account for that client.", path: "clients" },
    { what: "Your website", count: n.site, gives: "Whatever you published. Anyone can see it.", path: "site" },
  ].filter(({ count }) => count > 0);
}
