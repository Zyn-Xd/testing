import { env } from "../server/env";
import { Refuse } from "../server/http";
import { newId } from "./secrets";
import type { Member, Org, OrgKind, Role } from "./types";

// Addresses the platform needs for itself, or that could pass for it.
const reserved = new Set(["admin", "api", "app", "billing", "enter", "help", "join", "login", "new", "official", "photo", "s", "security", "settings", "shoots", "studio", "support", "www"]);

export function checkHandle(value: unknown) {
  const handle = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!/^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$/.test(handle) || handle.includes("--")) throw new Refuse(400, "The address needs 3 to 30 letters, numbers or single dashes.");
  if (reserved.has(handle)) throw new Refuse(409, "That address is taken.");
  return handle;
}

export async function handleTaken(handle: string) {
  return Boolean(await env.DB.prepare("SELECT 1 AS taken FROM orgs WHERE handle = ?").bind(handle).first());
}

/** The statements that make a workspace, so they can be saved together with a new account. */
export function newOrg(userId: string, { handle, name, kind }: { handle: string; name: string; kind: OrgKind }) {
  const id = newId();
  const now = Date.now();
  return [
    env.DB.prepare("INSERT INTO orgs (id, handle, name, kind, created_at) VALUES (?, ?, ?, ?, ?)").bind(id, handle, name, kind, now),
    env.DB.prepare("INSERT INTO members (org_id, user_id, role, created_at) VALUES (?, ?, 'owner', ?)").bind(id, userId, now),
  ];
}

export const orgsOf = async (userId: string) =>
  (await env.DB.prepare("SELECT o.id, o.handle, o.name, o.kind, o.currency, o.timezone, m.role FROM members m JOIN orgs o ON o.id = m.org_id WHERE m.user_id = ? ORDER BY o.name").bind(userId).all<Org & { role: Role }>()).results;

/** One line in the workspace's history. Add it to the same batch as the change it describes. */
export const logged = ({ org, user }: Member, action: string, subject: string, subjectId?: string) =>
  env.DB.prepare("INSERT INTO activity (id, org_id, user_id, action, subject, subject_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(newId(), org.id, user.id, action, subject, subjectId ?? null, Date.now());
