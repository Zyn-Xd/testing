import { env } from "../../server/env";
import type { Org } from "../types";
import { todayIn } from "../models/rules";
import { dateText } from "./time";

/** `path` is the page in the studio where the link was made, and can be cancelled. */
export type OpenLink = { id: string; what: string; name: string; path: string; ends: string };

const MOST = 500;
type Row = { id: string; name: string; record: string; day: string | null; at: number | null };
/** ?1 is the workspace, ?2 today and ?3 this moment. Each names what the link opens. */
const kinds: { what: string; path: (record: string) => string; sql: string }[] = [
  { what: "Call sheet", path: (id) => `bookings/${id}`, sql: "SELECT l.id, j.title AS name, j.id AS record, l.expires_on AS day, NULL AS at FROM booking_shares l JOIN jobs j ON j.id = l.job_id WHERE l.org_id = ?1 AND l.expires_on >= ?2" },
  { what: "Package for a client", path: (id) => `castings/packages/${id}`, sql: "SELECT l.id, p.title || ', ' || l.name AS name, p.id AS record, NULL AS day, l.expires_at AS at FROM package_links l JOIN packages p ON p.id = l.package_id WHERE l.org_id = ?1 AND l.cancelled_at IS NULL AND l.expires_at > ?3" },
  { what: "Quote or invoice", path: (id) => `money/documents/${id}`, sql: "SELECT l.id, d.bill_name AS name, d.id AS record, NULL AS day, l.expires_at AS at FROM money_links l JOIN money_documents d ON d.id = l.document_id WHERE l.org_id = ?1 AND l.cancelled_at IS NULL AND l.expires_at > ?3" },
  { what: "Contract to sign", path: (id) => `contracts/${id}`, sql: "SELECT s.id, d.title || ', ' || s.name AS name, d.id AS record, s.link_until AS day, NULL AS at FROM contract_signers s JOIN contract_documents d ON d.id = s.document_id WHERE s.org_id = ?1 AND s.token_hash IS NOT NULL AND s.link_until >= ?2 AND d.status IN ('sent', 'completed')" },
  { what: "Model’s own page", path: (id) => `models/${id}`, sql: "SELECT l.id, m.name, m.id AS record, l.expires_on AS day, NULL AS at FROM model_links l JOIN models m ON m.id = l.model_id WHERE l.org_id = ?1 AND l.expires_on >= ?2" },
  { what: "Comp card", path: (id) => `models/${id}/card`, sql: "SELECT l.id, m.name, m.id AS record, l.expires_on AS day, NULL AS at FROM card_links l JOIN models m ON m.id = l.model_id WHERE l.org_id = ?1 AND l.expires_on >= ?2" },
  { what: "Bookings in a calendar app", path: () => "bookings/calendar", sql: "SELECT l.id, u.name, u.id AS record, l.expires_on AS day, NULL AS at FROM calendar_links l JOIN users u ON u.id = l.user_id WHERE l.org_id = ?1 AND l.expires_on >= ?2" },
];

/** Every private link that still works, so nobody has to remember what was shared. The links themselves can't be shown: only their hashes are kept. */
export async function openLinks(org: Org): Promise<OpenLink[]> {
  const answers = await env.DB.batch<Row>(kinds.map(({ sql }) => env.DB.prepare(`WITH given AS (SELECT ?1, ?2, ?3) ${sql} ORDER BY name LIMIT ${MOST}`).bind(org.id, todayIn(org.timezone), Date.now())));
  return kinds.flatMap(({ what, path }, i) => answers[i].results.map((row) => ({ id: row.id, what, name: row.name, path: path(row.record), ends: row.day ? dateText(Date.parse(row.day), "UTC") : dateText(row.at!, org.timezone) })));
}
