import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { type Input, items, object, text, whole } from "../input";
import { logged } from "../orgs";
import { hashToken, newId, newToken } from "../secrets";
import type { Member } from "../types";
import { getCasting, PAGE } from "./castings";
import { loggedIfChanged } from "./save";
import type { PackageAnswer, PackageDetail, PackageItem, PackageLine, PackageLink, PackageRow } from "./types";

const MOST_MODELS = 60;
const MOST_LINKS = 20;
const DAY = 24 * 3_600_000;

export async function listPackages(orgId: string, page: number) {
  const { results } = await env.DB.prepare(
    `SELECT p.id, p.title, k.name AS client_name,
      (SELECT count(*) FROM package_models m WHERE m.package_id = p.id) AS models,
      (SELECT count(*) FROM package_links l WHERE l.package_id = p.id AND l.cancelled_at IS NULL AND l.expires_at > ?1) AS live_links,
      (SELECT count(DISTINCT a.model_id) FROM package_answers a WHERE a.package_id = p.id AND a.answer IS NOT NULL) AS answered
    FROM packages p LEFT JOIN clients k ON k.id = p.client_id AND k.org_id = p.org_id WHERE p.org_id = ?2 ORDER BY p.created_at DESC, p.id LIMIT ?3 OFFSET ?4`,
  ).bind(Date.now(), orgId, PAGE + 1, (page - 1) * PAGE).all<PackageLine>();
  return { packages: results.slice(0, PAGE), more: results.length > PAGE };
}

async function getPackage(orgId: string, id: string): Promise<PackageRow> {
  const pack = await env.DB.prepare(
    `SELECT p.id, p.title, p.intro, p.shown_at, p.client_id, k.name AS client_name, (SELECT count(*) FROM client_accounts a WHERE a.client_id = p.client_id) AS accounts, p.casting_id, c.title AS casting_title
    FROM packages p LEFT JOIN clients k ON k.id = p.client_id AND k.org_id = p.org_id LEFT JOIN castings c ON c.id = p.casting_id AND c.org_id = p.org_id WHERE p.id = ? AND p.org_id = ?`,
  ).bind(id, orgId).first<PackageRow>();
  if (!pack) throw new Refuse(404, "That package doesn’t exist.");
  return pack;
}
export async function packageDetail(orgId: string, id: string): Promise<PackageDetail> {
  const pack = await getPackage(orgId, id);
  const all = async <T>(sql: string) => (await env.DB.prepare(sql).bind(id, orgId).all<T>()).results;
  const [picked, links, answers] = await Promise.all([
    all<PackageItem>("SELECT p.model_id, m.name, p.note FROM package_models p JOIN models m ON m.id = p.model_id WHERE p.package_id = ? AND p.org_id = ? ORDER BY p.position"),
    all<PackageLink>("SELECT id, name, opens, expires_at, cancelled_at, created_at, hash LIKE 'account:%' AS account FROM package_links WHERE package_id = ? AND org_id = ? ORDER BY created_at DESC, id"),
    all<PackageAnswer>("SELECT link_id, model_id, answer, comment FROM package_answers WHERE package_id = ? AND org_id = ? ORDER BY updated_at"),
  ]);
  return { pack, items: picked, links, answers };
}

async function readPackage(orgId: string, input: Input) {
  const pack = {
    title: text(input.title, "The title", 120),
    intro: text(input.intro, "The message", 2000, false),
    client_id: input.client_id ? (await getCore("clients", orgId, input.client_id)).id : null,
    casting_id: input.casting_id ? (await getCasting(orgId, text(input.casting_id, "The casting", 100))).id : null,
  };
  const picked = items(input.models, "models", MOST_MODELS).map(object).map((item) => ({ model_id: text(item.model_id, "The model", 100), note: text(item.note, "The note", 500, false) }));
  if (!picked.length) throw new Refuse(400, "Add at least one model.");
  const ids = new Set(picked.map((item) => item.model_id));
  if (ids.size !== picked.length) throw new Refuse(400, "A model is in the list twice.");
  const found = await env.DB.prepare("SELECT count(*) AS n FROM models WHERE org_id = ? AND id IN (SELECT value FROM json_each(?))").bind(orgId, JSON.stringify([...ids])).first<{ n: number }>();
  if (found?.n !== ids.size) throw new Refuse(404, "One of those models doesn’t exist.");
  return { pack, list: JSON.stringify(picked) };
}
const savePicked = (orgId: string, id: string, list: string) => [
  env.DB.prepare("DELETE FROM package_models WHERE package_id = ? AND org_id = ? AND model_id NOT IN (SELECT value ->> 'model_id' FROM json_each(?))").bind(id, orgId, list),
  env.DB.prepare(
    `INSERT INTO package_models (package_id, model_id, org_id, position, note)
    SELECT p.id, m.id, p.org_id, i.key, i.value ->> 'note' FROM packages p JOIN json_each(?) i JOIN models m ON m.id = i.value ->> 'model_id' AND m.org_id = p.org_id WHERE p.id = ? AND p.org_id = ?
    ON CONFLICT (package_id, model_id) DO UPDATE SET position = excluded.position, note = excluded.note`,
  ).bind(list, id, orgId),
];

export async function createPackage(member: Member, input: Input) {
  const { pack, list } = await readPackage(member.org.id, input);
  const id = newId();
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO packages (id, org_id, client_id, casting_id, title, intro, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(id, member.org.id, pack.client_id, pack.casting_id, pack.title, pack.intro, now, now),
    ...savePicked(member.org.id, id, list),
    logged(member, "Made a package", pack.title, id),
  ]);
  return id;
}
export async function updatePackage(member: Member, id: string, input: Input) {
  await getPackage(member.org.id, id);
  const { pack, list } = await readPackage(member.org.id, input);
  await env.DB.batch([
    env.DB.prepare("UPDATE packages SET shown_at = CASE WHEN client_id IS ?1 THEN shown_at END, client_id = ?1, casting_id = ?2, title = ?3, intro = ?4, updated_at = ?5 WHERE id = ?6 AND org_id = ?7").bind(pack.client_id, pack.casting_id, pack.title, pack.intro, Date.now(), id, member.org.id),
    loggedIfChanged(member, "Changed a package", pack.title, id),
    ...savePicked(member.org.id, id, list),
  ]);
}
/** Puts a package in the client's account, or takes it back. Answers already given are kept either way. */
export async function showPackage(member: Member, id: string, on: boolean) {
  const pack = await getPackage(member.org.id, id);
  if (on && !pack.client_id) throw new Refuse(409, "Choose a client for this package first.");
  await env.DB.batch([
    env.DB.prepare("UPDATE packages SET shown_at = ? WHERE id = ? AND org_id = ? AND client_id IS ? AND (shown_at IS NULL) = ?").bind(on ? Date.now() : null, id, member.org.id, pack.client_id, on ? 1 : 0),
    loggedIfChanged(member, on ? "Showed a package to the client" : "Stopped showing a package to the client", pack.title, id),
  ]);
}
export async function deletePackage(member: Member, id: string) {
  const pack = await getPackage(member.org.id, id);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM packages WHERE id = ? AND org_id = ?").bind(id, member.org.id),
    loggedIfChanged(member, "Deleted a package", pack.title, id),
  ]);
}

/**
 * Shortlists everyone a client said yes to in the casting this package is for. Only people still waiting for the client's answer move:
 * someone at a callback, chosen or passed on has been decided by the team since. A "no" from another person on the client's side stops it.
 */
export async function shortlistYeses(member: Member, id: string) {
  const pack = await getPackage(member.org.id, id);
  if (!pack.casting_id) throw new Refuse(409, "This package isn’t for a casting.");
  const casting = await getCasting(member.org.id, pack.casting_id);
  if (casting.status !== "open") throw new Refuse(409, "Open the casting before you move people on.");
  const [moved] = await env.DB.batch<{ id: string }>([
    env.DB.prepare(
      `UPDATE casting_people SET stage = 'shortlisted', updated_at = ?1 WHERE casting_id = ?2 AND org_id = ?3 AND stage = 'sent' AND (SELECT status FROM castings WHERE id = ?2) = 'open'
      AND EXISTS (SELECT 1 FROM package_answers a WHERE a.package_id = ?4 AND a.model_id = casting_people.model_id AND a.answer = 'yes')
      AND NOT EXISTS (SELECT 1 FROM package_answers a WHERE a.package_id = ?4 AND a.model_id = casting_people.model_id AND a.answer = 'no') RETURNING id`,
    ).bind(Date.now(), casting.id, member.org.id, id),
    loggedIfChanged(member, "Shortlisted the client’s yeses", casting.title, casting.id),
  ]);
  return moved.results.length;
}

/** Makes a private link. The token is given back once and only its hash is kept, so it can't be shown again. */
export async function createLink(member: Member, id: string, input: Input) {
  const pack = await getPackage(member.org.id, id);
  const name = text(input.name, "Who the link is for", 120);
  const days = whole(input.days, "How many days it works for", 1, 90);
  const token = newToken();
  const now = Date.now();
  const [made] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO package_links (id, org_id, package_id, name, hash, expires_at, created_at) SELECT ?1, p.org_id, p.id, ?2, ?3, ?4, ?5 FROM packages p
      WHERE p.id = ?6 AND p.org_id = ?7 AND (SELECT count(*) FROM package_links l WHERE l.package_id = p.id AND l.hash NOT LIKE 'account:%') < ?8 RETURNING id`,
    ).bind(newId(), name, await hashToken(token), now + days * DAY, now, id, member.org.id, MOST_LINKS),
    loggedIfChanged(member, `Made a private link for ${name}`, pack.title, id),
  ]);
  if (!made.results.length) throw new Refuse(409, `A package can have up to ${MOST_LINKS} links.`);
  return `/s/castings/${token}`;
}
/** Stops a link working. Its answers are kept. */
export async function cancelLink(member: Member, id: string, linkId: string) {
  const pack = await getPackage(member.org.id, id);
  const link = await env.DB.prepare("SELECT name FROM package_links WHERE id = ? AND package_id = ? AND org_id = ?").bind(linkId, id, member.org.id).first<{ name: string }>();
  if (!link) throw new Refuse(404, "That link doesn’t exist.");
  await env.DB.batch([
    env.DB.prepare("UPDATE package_links SET cancelled_at = ? WHERE id = ? AND org_id = ? AND cancelled_at IS NULL").bind(Date.now(), linkId, member.org.id),
    loggedIfChanged(member, `Cancelled the private link for ${link.name}`, pack.title, id),
  ]);
}
