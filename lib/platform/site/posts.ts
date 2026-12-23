import type { Both } from "@/lib/types";
import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { todayIn } from "../bookings/days";
import { day, type Input, oneOf, text, whole } from "../input";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { both } from "./check";
import { clash, checkReferences, getDraft } from "./data";
import { postSlug } from "./post-words";

const MOST = 500;
export const POSTS_A_PAGE = 12;

type Row = { id: string; slug: string; state: "draft" | "live"; publish_on: string; title_en: string; title_fr: string; summary_en: string; summary_fr: string; body_en: string; body_fr: string; image: string | null; revision: number };
export type Post = { id: string; slug: string; state: "draft" | "live"; publishOn: string; title: Both; summary: Both; body: Both; image: string; revision: number };
export type PostLine = Omit<Post, "body" | "revision">;
const columns = "id, slug, state, publish_on, title_en, title_fr, summary_en, summary_fr, image";
const toLine = (row: Omit<Row, "body_en" | "body_fr" | "revision">): PostLine => ({ id: row.id, slug: row.slug, state: row.state, publishOn: row.publish_on, title: { en: row.title_en, fr: row.title_fr }, summary: { en: row.summary_en, fr: row.summary_fr }, image: row.image ?? "" });
const toPost = (row: Row): Post => ({ ...toLine(row), body: { en: row.body_en, fr: row.body_fr }, revision: row.revision });

/** Every post, for the studio, newest day first. */
export const listPosts = async (orgId: string) =>
  (await env.DB.prepare(`SELECT ${columns} FROM site_posts WHERE org_id = ? ORDER BY publish_on DESC, created_at DESC LIMIT ${MOST}`).bind(orgId).all<Row>()).results.map(toLine);
export async function getPost(orgId: string, id: string): Promise<Post> {
  const row = await env.DB.prepare(`SELECT ${columns}, body_en, body_fr, revision FROM site_posts WHERE id = ? AND org_id = ?`).bind(id, orgId).first<Row>();
  if (!row) throw new Refuse(404, "That news doesn’t exist.");
  return toPost(row);
}

const shown = "org_id = ?1 AND state = 'live' AND publish_on <= ?2";
/** What visitors may read now. One more than a page is asked for, to know whether there are older ones. */
export async function shownPosts(orgId: string, today: string, page: number) {
  const { results } = await env.DB.prepare(`SELECT ${columns} FROM site_posts WHERE ${shown} ORDER BY publish_on DESC, created_at DESC LIMIT ?3 OFFSET ?4`).bind(orgId, today, POSTS_A_PAGE + 1, (page - 1) * POSTS_A_PAGE).all<Row>();
  return { posts: results.slice(0, POSTS_A_PAGE).map(toLine), more: results.length > POSTS_A_PAGE };
}
export const hasNews = async (orgId: string, today: string) => (await env.DB.prepare(`SELECT 1 AS found FROM site_posts WHERE ${shown} LIMIT 1`).bind(orgId, today).first()) !== null;
/** One post by its address. `any` is for a manager looking at a draft. */
export async function postAt(orgId: string, today: string, slug: string, any: boolean): Promise<Post | null> {
  const row = await env.DB.prepare(`SELECT ${columns}, body_en, body_fr, revision FROM site_posts WHERE slug = ?3 AND ${any ? "org_id = ?1 AND ?2 <> ''" : shown}`).bind(orgId, today, slug).first<Row>();
  return row && toPost(row);
}
export const shownSlugs = async (orgId: string, today: string) =>
  (await env.DB.prepare(`SELECT slug, updated_at FROM site_posts WHERE ${shown} ORDER BY publish_on DESC LIMIT ${MOST}`).bind(orgId, today).all<{ slug: string; updated_at: number }>()).results;

/** Starts a draft with only a title. Its address comes from the title, with a number added when it is taken. */
export async function addPost(member: Member, input: Input) {
  const { org } = member;
  const title = text(input.title, "The title", 120);
  await getDraft(org.id);
  const count = await env.DB.prepare("SELECT count(*) AS n FROM site_posts WHERE org_id = ?").bind(org.id).first<{ n: number }>();
  if ((count?.n ?? 0) >= MOST) throw new Refuse(409, `You can keep up to ${MOST} pieces of news. Delete some old ones first.`);
  const wanted = postSlug(title) || "news";
  const { results } = await env.DB.prepare("SELECT slug FROM site_posts WHERE org_id = ?1 AND (slug = ?2 OR slug GLOB ?2 || '-*')").bind(org.id, wanted).all<{ slug: string }>();
  const taken = new Set(results.map((row) => row.slug));
  let slug = wanted;
  for (let n = 2; taken.has(slug); n++) slug = `${wanted}-${n}`;
  const id = newId();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO site_posts (id, org_id, slug, publish_on, title_en, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)").bind(id, org.id, slug, todayIn(org.timezone), title, now),
    logged(member, "started some website news", title, id),
  ]);
  return id;
}

/** Saves a post. Putting it live shows it to visitors on its day, and saving a live one changes it straight away. */
export async function savePost(member: Member, id: string, input: Input) {
  const { org } = member;
  const before = await getPost(org.id, id);
  const state = oneOf(input.state, ["draft", "live"] as const, "Whether it shows");
  const title = both(input.title, "The title", 120, true);
  const summary = both(input.summary, "The summary", 300);
  const body = both(input.body, "The text", 20_000, state === "live");
  const image = text(input.image, "The photo", 40, false);
  if (image) await checkReferences(org.id, { sections: [] }, [image]);
  const slug = postSlug(text(input.slug, "The address", 80));
  if (!slug) throw new Refuse(400, "The address needs some letters or numbers.");
  const values = [slug, state, day(input.publishOn, "The day it shows"), title.en, title.fr, summary.en, summary.fr, body.en, body.fr, image || null, Date.now(), id, org.id, whole(input.revision, "The revision", 1, 1e9)];
  try {
    const [saved] = await env.DB.batch<{ revision: number }>([
      env.DB.prepare("UPDATE site_posts SET slug = ?, state = ?, publish_on = ?, title_en = ?, title_fr = ?, summary_en = ?, summary_fr = ?, body_en = ?, body_fr = ?, image = ?, updated_at = ?, revision = revision + 1 WHERE id = ? AND org_id = ? AND revision = ? RETURNING revision").bind(...values),
      ...(before.state === state ? [] : [logged(member, state === "live" ? "put news on the website" : "took news off the website", title.en, id)]),
    ]);
    if (!saved.results.length) throw new Refuse(409, "Someone else has changed this. Copy anything you want to keep, then reload to see the latest.");
    return { revision: saved.results[0].revision, slug };
  } catch (error) {
    if (clash(error)) throw new Refuse(409, "Other news already has that address.");
    throw error;
  }
}
export async function deletePost(member: Member, id: string) {
  const post = await getPost(member.org.id, id);
  await env.DB.batch([env.DB.prepare("DELETE FROM site_posts WHERE id = ? AND org_id = ?").bind(id, member.org.id), logged(member, "deleted website news", post.title.en, id)]);
}
