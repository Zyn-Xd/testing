import { env } from "../../server/env";
import type { AccountVisit } from "./visit";

/* News for a model's own account. Each statement goes in the same batch as the change it tells about, and does nothing for a model without an account. */

const KEEP = 90 * 24 * 3_600_000;
export type News = { id: string; text: string; path: string; created_at: number };

/** `path` is a page of their own area, such as "work". `about` is the record's id, needed if the news may have to be taken back. */
export const tellModel = (orgId: string, modelId: string, text: string, path: string, about = "") =>
  env.DB.prepare("INSERT INTO model_news (id, org_id, model_id, text, path, created_at, about) SELECT lower(hex(randomblob(16))), ?1, ?2, ?3, ?4, ?5, ?6 WHERE EXISTS (SELECT 1 FROM model_accounts a WHERE a.org_id = ?1 AND a.model_id = ?2)").bind(orgId, modelId, text.slice(0, 300), path, Date.now(), about);

/** Takes back news about something they may no longer see. */
export const untell = (orgId: string, about: string) => env.DB.prepare("DELETE FROM model_news WHERE org_id = ? AND about = ?").bind(orgId, about);
/** Takes back every amount, for when an agency stops showing pay. */
export const untellPay = (orgId: string) => env.DB.prepare("DELETE FROM model_news WHERE org_id = ? AND path = 'pay'").bind(orgId);

/**
 * Tells everyone on a booking how it stands for them now, and anyone who is no longer on it.
 * It compares with the last thing they were told, so it can follow any change without knowing what changed.
 */
export const tellAboutJob = (orgId: string, jobId: string, dates: string) =>
  env.DB.prepare(
    `INSERT INTO model_news (id, org_id, model_id, about, text, path, created_at)
     SELECT lower(hex(randomblob(16))), ?1, model_id, ?2, now_text, 'work', ?4 FROM (
       SELECT a.model_id, m.job_id IS NOT NULL AND j.status IN ('option', 'confirmed') AS on_it,
         CASE WHEN m.job_id IS NULL OR j.status NOT IN ('option', 'confirmed') THEN j.title || ' isn’t going ahead for you.' WHEN j.status = 'option' THEN 'On hold: ' || j.title || ', ' || ?3 ELSE 'Confirmed: ' || j.title || ', ' || ?3 END AS now_text,
         (SELECT n.text FROM model_news n WHERE n.model_id = a.model_id AND n.about = ?2 ORDER BY n.created_at DESC, n.rowid DESC LIMIT 1) AS told
       FROM jobs j JOIN (SELECT DISTINCT model_id FROM model_accounts WHERE org_id = ?1) a LEFT JOIN job_models m ON m.job_id = j.id AND m.model_id = a.model_id
       WHERE j.id = ?2 AND j.org_id = ?1 AND j.status <> 'done'
     ) WHERE told IS NOT now_text AND (on_it OR told IS NOT NULL)`,
  ).bind(orgId, jobId, dates, Date.now());

/** For a booking about to be deleted: tells those who last heard it was on, unless it's over. Run it before the booking goes. */
export const tellJobGone = (orgId: string, jobId: string, today: string) =>
  env.DB.prepare(
    `INSERT INTO model_news (id, org_id, model_id, about, text, path, created_at)
     SELECT lower(hex(randomblob(16))), ?1, m.model_id, ?2, j.title || ' isn’t going ahead for you.', 'work', ?4 FROM jobs j JOIN job_models m ON m.job_id = j.id
     WHERE j.id = ?2 AND j.org_id = ?1 AND j.status IN ('option', 'confirmed') AND coalesce(j.ends_on, j.starts_on) >= ?3 AND EXISTS (SELECT 1 FROM model_news n WHERE n.model_id = m.model_id AND n.about = ?2)`,
  ).bind(orgId, jobId, today, Date.now());

/** Tells everyone who was invited to a casting at that moment. */
export const tellInvited = (orgId: string, castingId: string, title: string, at: number) =>
  env.DB.prepare(
    `INSERT INTO model_news (id, org_id, model_id, about, text, path, created_at)
     SELECT DISTINCT lower(hex(randomblob(16))), ?1, p.model_id, ?2, ?3, 'work#casting-' || p.id, ?4 FROM casting_invites i JOIN casting_people p ON p.id = i.person_id
     WHERE i.org_id = ?1 AND p.casting_id = ?2 AND i.invited_at = ?4 AND EXISTS (SELECT 1 FROM model_accounts a WHERE a.model_id = p.model_id)`,
  ).bind(orgId, castingId, `You’re invited to a casting: ${title}`.slice(0, 300), at);

/** The last few, with whether each came since this person last looked. */
export async function newsFor({ model_id, user }: AccountVisit) {
  return (await env.DB.prepare(
    "SELECT n.id, n.text, n.path, n.created_at, n.created_at > coalesce(a.seen_at, 0) AS fresh FROM model_news n JOIN model_accounts a ON a.model_id = n.model_id AND a.user_id = ?2 WHERE n.model_id = ?1 ORDER BY n.created_at DESC, n.rowid DESC LIMIT 12",
  ).bind(model_id, user.id).all<News & { fresh: number }>()).results;
}

/** Notes that this person has looked, so the agency can tell and the next news stands out. Old news goes. */
export async function markSeen({ model_id, user }: AccountVisit) {
  const now = Date.now();
  await env.DB.batch([
    env.DB.prepare("UPDATE model_accounts SET seen_at = ? WHERE model_id = ? AND user_id = ?").bind(now, model_id, user.id),
    env.DB.prepare("DELETE FROM model_news WHERE model_id = ? AND created_at < ?").bind(model_id, now - KEEP),
  ]);
}
