import { env } from "../server/env";
import { Refuse } from "../server/http";
import type { ClientRow, JobRow, ModelRow } from "./types";

type Rows = { models: ModelRow; clients: ClientRow; jobs: JobRow };
const names = { models: "model", clients: "client", jobs: "booking" } as const;

/** Lists for menus and pickers. Table names come from this file, never from a visitor. */
export const listCore = async <T extends keyof Rows>(table: T, orgId: string): Promise<Rows[T][]> =>
  (await env.DB.prepare(`SELECT * FROM ${table} WHERE org_id = ? ORDER BY ${table === "jobs" ? "title" : "name"} LIMIT 1000`).bind(orgId).all<Rows[T]>()).results;

/** One record, only if it belongs to this workspace. Use it to check every id a visitor sends. */
export async function getCore<T extends keyof Rows>(table: T, orgId: string, id: unknown): Promise<Rows[T]> {
  const row = typeof id === "string" ? await env.DB.prepare(`SELECT * FROM ${table} WHERE id = ? AND org_id = ?`).bind(id, orgId).first<Rows[T]>() : null;
  if (!row) throw new Refuse(404, `That ${names[table]} doesn’t exist.`);
  return row;
}
