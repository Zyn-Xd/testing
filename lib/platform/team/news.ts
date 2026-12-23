import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { type Input, text } from "../input";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { notify } from "./notify";
import { mustHaveChanged, save } from "./save";

export const NEWS_A_PAGE = 10;
export type NewsRow = { id: string; title: string; body: string; created_at: number; edited_at: number | null; name: string | null; unread: number };

/** Newest first. `unread` is about the person looking. */
export async function listNews({ org, user }: Member, page: number) {
  const [rows, count] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare(
      "SELECT a.id, a.title, a.body, a.created_at, a.edited_at, u.name, EXISTS (SELECT 1 FROM team_notices n WHERE n.announcement_id = a.id AND n.user_id = ?2 AND n.read_at IS NULL) AS unread FROM team_announcements a LEFT JOIN users u ON u.id = a.user_id WHERE a.org_id = ?1 ORDER BY a.created_at DESC, a.id LIMIT ?3 OFFSET ?4",
    ).bind(org.id, user.id, NEWS_A_PAGE, (page - 1) * NEWS_A_PAGE),
    env.DB.prepare("SELECT count(*) AS n FROM team_announcements WHERE org_id = ?").bind(org.id),
  ]);
  return { news: rows.results as NewsRow[], total: Number(count.results[0].n) };
}

export async function postNews(member: Member, input: Input) {
  const title = text(input.title, "The title", 120);
  const body = text(input.body, "The announcement", 4000);
  const id = newId();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO team_announcements (id, org_id, user_id, title, body, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id, member.org.id, member.user.id, title, body, Date.now()),
    notify(member.org.id, { to: "read", except: member.user.id, text: `Announcement: ${title}`, path: "team/news", announcementId: id }),
    logged(member, "posted an announcement", title, id),
  ]);
  return id;
}

/** Changes the words. Anyone who hasn't opened it yet sees the new title in their notification, and nobody is told again. */
export async function changeNews(member: Member, id: string, input: Input) {
  const title = text(input.title, "The title", 120);
  const body = text(input.body, "The announcement", 4000);
  const found = await env.DB.prepare("SELECT 1 AS found FROM team_announcements WHERE id = ? AND org_id = ?").bind(id, member.org.id).first();
  if (!found) throw new Refuse(404, "That announcement doesn’t exist.");
  await save([
    env.DB.prepare("UPDATE team_announcements SET title = ?, body = ?, edited_at = ? WHERE id = ? AND org_id = ?").bind(title, body, Date.now(), id, member.org.id),
    mustHaveChanged(),
    env.DB.prepare("UPDATE team_notices SET text = ? WHERE announcement_id = ? AND org_id = ?").bind(`Announcement: ${title}`, id, member.org.id),
    logged(member, "changed an announcement", title, id),
  ]);
}

export async function deleteNews(member: Member, id: string) {
  const found = await env.DB.prepare("SELECT title FROM team_announcements WHERE id = ? AND org_id = ?").bind(id, member.org.id).first<{ title: string }>();
  if (!found) throw new Refuse(404, "That announcement doesn’t exist.");
  await save([
    env.DB.prepare("DELETE FROM team_announcements WHERE id = ? AND org_id = ?").bind(id, member.org.id),
    mustHaveChanged(),
    logged(member, "deleted an announcement", found.title, id),
  ]);
}

/** Marks the announcements someone has just been shown as read. */
export const markNewsRead = ({ org, user }: Member) =>
  env.DB.prepare("UPDATE team_notices SET read_at = ? WHERE org_id = ? AND user_id = ? AND announcement_id IS NOT NULL AND read_at IS NULL").bind(Date.now(), org.id, user.id).run();
