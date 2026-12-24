import { env } from "../../server/env";
import { type Input, whole } from "../input";
import { logged } from "../orgs";
import type { Member } from "../types";
import { change } from "./change";

/** The first invoice's number, and whether it's too late to choose it. */
export async function getNumbers(orgId: string) {
  const row = await env.DB.prepare(
    "SELECT coalesce((SELECT first_invoice FROM money_numbers WHERE org_id = ?1), 1) AS first, EXISTS (SELECT 1 FROM money_documents WHERE org_id = ?1 AND kind = 'invoice' AND number IS NOT NULL) AS started",
  ).bind(orgId).first<{ first: number; started: number }>();
  return { first: row?.first ?? 1, started: row?.started === 1 };
}
export async function saveFirstNumber(member: Member, input: Input) {
  const first = whole(input.first, "The first number", 1, 1_000_000);
  await change([
    env.DB.prepare("INSERT INTO money_numbers (org_id, first_invoice) VALUES (?, ?) ON CONFLICT (org_id) DO UPDATE SET first_invoice = excluded.first_invoice").bind(member.org.id, first),
    logged(member, `set invoices to start from ${first}`, ""),
  ]);
}
