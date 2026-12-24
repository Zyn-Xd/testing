import type { Metadata } from "next";
import { env } from "../server/env";
import { pageMember } from "./session";

/* Where each kind of record keeps the name people know it by. Never from a visitor. */
const names = { models: "name", clients: "name", jobs: "title", castings: "title" } as const;

/** The browser tab's title for a page about one record, so several open tabs can be told apart. */
export const recordTitle = (table: keyof typeof names, plain: string) => async ({ params }: { params: Promise<{ org: string } & Record<string, string>> }): Promise<Metadata> => {
  const { org: handle, ...rest } = await params;
  // The page itself says when someone can't open it. Here they only get the plain word, never a name.
  const org = await pageMember(handle).then((member) => member.org, () => null);
  const row = org && (await env.DB.prepare(`SELECT ${names[table]} AS name FROM ${table} WHERE id = ? AND org_id = ?`).bind(rest.id ?? rest.client ?? "", org.id).first<{ name: string }>());
  return { title: row ? `${row.name}, ${plain.toLowerCase()}` : plain };
};
