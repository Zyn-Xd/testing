import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { needBranch } from "../branches";
import { type Input, items, oneOf, text } from "../input";
import { logged } from "../orgs";
import type { Member } from "../types";

const MOST = 100;
const MOST_TAGS = 20;
export const severalActions = ["tag", "untag", "branch", "active", "paused", "archived"] as const;
const said = { tag: "added the tag", untag: "took off the tag", active: "made active", paused: "paused", archived: "archived" } as const;

/** Changes many models at once, all or nothing. Answers with how many really changed. */
export async function changeSeveral(member: Member, input: Input) {
  const { org } = member;
  const action = oneOf(input.action, severalActions, "The change");
  const ids = [...new Set(items(input.models, "models at once", MOST).map((id) => text(id, "A model", 100)))];
  if (!ids.length) throw new Refuse(400, "Choose at least one model.");
  const list = JSON.stringify(ids);
  const known = await env.DB.prepare("SELECT count(*) AS n FROM models WHERE org_id = ? AND id IN (SELECT value FROM json_each(?))").bind(org.id, list).first<{ n: number }>();
  if (known?.n !== ids.length) throw new Refuse(404, "One of those models doesn’t exist any more. Reload the page.");
  const many = `${ids.length} ${ids.length === 1 ? "model" : "models"}`;
  if (action === "tag" || action === "untag") {
    const tag = text(input.tag, "The tag", 40);
    if (tag.includes(",")) throw new Refuse(400, "A tag can’t have a comma in it.");
    if (action === "tag") {
      const full = await env.DB.prepare(
        `SELECT m.name FROM models m WHERE m.org_id = ?1 AND m.id IN (SELECT value FROM json_each(?2)) AND (SELECT count(*) FROM model_labels l WHERE l.model_id = m.id AND l.org_id = ?1 AND l.kind = 'tag' AND l.label <> ?3) >= ${MOST_TAGS} LIMIT 1`,
      ).bind(org.id, list, tag).first<{ name: string }>();
      if (full) throw new Refuse(409, `${full.name} already has ${MOST_TAGS} tags. Take one off first.`);
    }
    const change = action === "tag"
      ? env.DB.prepare("INSERT OR IGNORE INTO model_labels (model_id, org_id, kind, label) SELECT value, ?1, 'tag', ?3 FROM json_each(?2) RETURNING model_id")
      : env.DB.prepare("DELETE FROM model_labels WHERE org_id = ?1 AND kind = 'tag' AND label = ?3 AND model_id IN (SELECT value FROM json_each(?2)) RETURNING model_id");
    const [changed] = await env.DB.batch([change.bind(org.id, list, tag), logged(member, `${said[action]} “${tag}” ${action === "tag" ? "to" : "from"}`, many)]);
    return changed.results.length;
  }
  if (action === "branch") {
    const branch = await needBranch(org.id, input.branch);
    const [changed] = await env.DB.batch([
      env.DB.prepare("UPDATE models SET branch_id = ?1 WHERE org_id = ?2 AND branch_id IS NOT ?1 AND id IN (SELECT value FROM json_each(?3)) RETURNING id").bind(branch?.id ?? null, org.id, list),
      logged(member, branch ? `moved to the ${branch.name} branch` : "took out of their branch", many),
    ]);
    return changed.results.length;
  }
  const [changed] = await env.DB.batch([
    env.DB.prepare("UPDATE models SET status = ?1, updated_at = ?2 WHERE org_id = ?3 AND status <> ?1 AND id IN (SELECT value FROM json_each(?4)) RETURNING id").bind(action, Date.now(), org.id, list),
    logged(member, said[action], many),
  ]);
  return changed.results.length;
}
