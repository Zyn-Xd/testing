import { env } from "../server/env";
import { Refuse } from "../server/http";
import { feesOk } from "./contracts/access";
import { can } from "./permissions";
import type { Member } from "./types";

export type Found = { id: string; name: string; note: string; path: string };
export type FoundGroup = { name: string; items: Found[] };

const EACH = 6;
const LONGEST = 80;

/** Looks through everything this member may see. Names that start with the words come first. */
export async function searchEverything(member: Member, value: unknown): Promise<FoundGroup[]> {
  const words = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  if (words.length > LONGEST) throw new Refuse(400, `Search for up to ${LONGEST} characters.`);
  if (words.length < 2) return [];
  const { org, role } = member;
  // ?1 is the workspace and ?2 the words. A place is a column, never something a visitor sent.
  const has = (...places: string[]) => `(${places.map((place) => `instr(lower(${place}), lower(?2)) > 0`).join(" OR ")})`;
  const first = (place: string) => `ORDER BY instr(lower(${place}), lower(?2)) <> 1, ${place} COLLATE NOCASE LIMIT ${EACH}`;
  const write = can(role, "write");
  const groups: { name: string; path: string; sql: string; more?: unknown[] }[] = [
    {
      name: "Models", path: "models/",
      sql: `SELECT m.id, m.name, trim(coalesce(d.city, '') || CASE m.status WHEN 'archived' THEN ' Archived' ELSE '' END) AS note FROM models m LEFT JOIN model_details d ON d.model_id = m.id AND d.org_id = m.org_id
        WHERE m.org_id = ?1 AND ${has("m.name", "coalesce(d.city, '')", ...(write ? ["m.email"] : []))} ${first("m.name")}`,
    },
    {
      name: "Bookings", path: "bookings/",
      sql: `SELECT j.id, j.title AS name, trim(coalesce(c.name, '') || ' ' || coalesce(j.starts_on, '')) AS note FROM jobs j LEFT JOIN clients c ON c.id = j.client_id AND c.org_id = j.org_id LEFT JOIN booking_details d ON d.job_id = j.id AND d.org_id = j.org_id
        WHERE j.org_id = ?1 AND ${has("j.title", "coalesce(d.location, '')")} ${first("j.title")}`,
    },
    {
      name: "Clients", path: "clients/",
      sql: `SELECT c.id, c.name, coalesce((SELECT k.name FROM client_contacts k WHERE k.client_id = c.id AND k.org_id = c.org_id AND ${has("k.name", "k.email")} LIMIT 1), c.email) AS note FROM clients c
        WHERE c.org_id = ?1 AND (${has("c.name", "c.email")} OR EXISTS (SELECT 1 FROM client_contacts k WHERE k.client_id = c.id AND k.org_id = c.org_id AND ${has("k.name", "k.email")})) ${first("c.name")}`,
    },
    ...(write ? [{ name: "Scouting", path: "scouting/", sql: `SELECT id, name, city AS note FROM scouted WHERE org_id = ?1 AND model_id IS NULL AND ${has("name", "city", "email", "social")} ${first("name")}` }] : []),
    { name: "Test shoots", path: "tests/", sql: `SELECT id, title AS name, day AS note FROM test_shoots WHERE org_id = ?1 AND ${has("title", "place")} ${first("title")}` },
    { name: "Castings", path: "castings/", sql: `SELECT id, title AS name, location AS note FROM castings WHERE org_id = ?1 AND ${has("title", "location")} ${first("title")}` },
    { name: "Packages", path: "castings/packages/", sql: `SELECT id, title AS name, '' AS note FROM packages WHERE org_id = ?1 AND ${has("title")} ${first("title")}` },
    // Someone who can't see fees gets neither the name nor a way to guess it.
    { name: "Contracts", path: "contracts/", sql: `SELECT id, title AS name, status AS note FROM contract_documents WHERE org_id = ?1 AND (fees = 0 OR ?3 = 1) AND ${has("title")} ${first("title")}`, more: [feesOk(member)] },
    ...(can(role, "money")
      ? [{
          name: "Invoices and quotes", path: "money/documents/",
          sql: `SELECT id, upper(substr(kind, 1, 1)) || substr(kind, 2) || coalesce(' ' || number, ' draft') AS name, bill_name || CASE reference WHEN '' THEN '' ELSE ', ' || reference END AS note FROM money_documents
            WHERE org_id = ?1 AND (${has("bill_name", "reference")} OR CAST(number AS TEXT) = ?2) ORDER BY created_at DESC LIMIT ${EACH}`,
        }]
      : []),
  ];
  const answers = await env.DB.batch<Omit<Found, "path">>(groups.map(({ sql, more = [] }) => env.DB.prepare(sql).bind(org.id, words, ...more)));
  return groups.map(({ name, path }, i) => ({ name, items: answers[i].results.map((row) => ({ ...row, path: path + row.id })) })).filter((group) => group.items.length);
}
