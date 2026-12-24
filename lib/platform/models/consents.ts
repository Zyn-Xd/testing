import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { todayIn } from "../bookings/days";
import { getCore } from "../core";
import { day, type Input, oneOf, text } from "../input";
import { logged } from "../orgs";
import { newId } from "../secrets";
import { notify } from "../team/notify";
import type { Member } from "../types";
import { type Consent, consentKinds } from "./consent-words";
import { tellModel } from "../me/news";
import type { Visit } from "../me/visit";

/* Asking a model before their image is copied or changed. Each request names what is paid for it, so staff need the `money` permission. */

const MOST = 100;
const columns = "id, kind, who, what, pay, from_on, until, asked_at, asked_by, answer, note, answered_at, ended_at";
export const listConsents = async (orgId: string, modelId: string) =>
  (await env.DB.prepare(`SELECT ${columns} FROM model_consents WHERE org_id = ? AND model_id = ? ORDER BY asked_at DESC, rowid DESC LIMIT ${MOST}`).bind(orgId, modelId).all<Consent>()).results;

export async function askConsent(member: Member, modelId: string, input: Input) {
  const { org, user } = member;
  const model = await getCore("models", org.id, modelId);
  if (model.status === "archived") throw new Refuse(409, "This model is archived.");
  const kind = oneOf(input.kind, consentKinds, "What you’re asking for");
  const [from_on, until] = [day(input.from_on, "The first day") as string, day(input.until, "The last day") as string];
  if (until < from_on) throw new Refuse(400, "The last day is before the first.");
  if (until < todayIn(org.timezone)) throw new Refuse(400, "The last day has passed.");
  const values = [text(input.who, "Who will do it", 160), text(input.what, "What it’s for", 1000), text(input.pay, "What they’ll be paid", 300)];
  const count = await env.DB.prepare("SELECT count(*) AS n FROM model_consents WHERE org_id = ? AND model_id = ?").bind(org.id, model.id).first<{ n: number }>();
  if ((count?.n ?? 0) >= MOST) throw new Refuse(409, `A model can have up to ${MOST} of these.`);
  const id = newId();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO model_consents (id, org_id, model_id, kind, who, what, pay, from_on, until, asked_at, asked_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").bind(id, org.id, model.id, kind, ...values, from_on, until, Date.now(), user.name),
    logged(member, "asked for permission to use the image of", model.name, model.id),
    tellModel(org.id, model.id, "Your agency asks about a use of your image", `work#consent-${id}`),
  ]);
  return id;
}

/** Takes back a question nobody has answered. An answer is a record, so it stays. */
export async function dropConsent(member: Member, modelId: string, id: string) {
  const model = await getCore("models", member.org.id, modelId);
  const gone = await env.DB.prepare("DELETE FROM model_consents WHERE id = ? AND model_id = ? AND org_id = ? AND answer IS NULL RETURNING id").bind(id, model.id, member.org.id).first();
  if (!gone) {
    const kept = await env.DB.prepare("SELECT 1 AS found FROM model_consents WHERE id = ? AND model_id = ? AND org_id = ?").bind(id, model.id, member.org.id).first();
    throw kept ? new Refuse(409, "They’ve answered, so it stays on record.") : new Refuse(404, "That isn’t there any more.");
  }
  await logged(member, "took back a question about the image of", model.name, model.id).run();
}

export type OwnConsent = Pick<Consent, "id" | "kind" | "who" | "what" | "pay" | "from_on" | "until" | "answer" | "note">;
/** What a model has been asked, and what they said yes to, while it still matters. */
export const ownConsents = async (orgId: string, modelId: string, today: string) =>
  (await env.DB.prepare("SELECT id, kind, who, what, pay, from_on, until, answer, note FROM model_consents WHERE org_id = ? AND model_id = ? AND ended_at IS NULL AND until >= ? ORDER BY answer IS NOT NULL, asked_at DESC LIMIT 50").bind(orgId, modelId, today).all<OwnConsent>()).results;

/** The model's answer. A yes can become a no at any time. A no is final, and the agency has to ask again. */
export async function answerConsent(link: Visit, input: { id: unknown; answer: "yes" | "no"; note: string }) {
  const saved = await env.DB.prepare(
    `UPDATE model_consents SET answer = coalesce(answer, ?1), note = ?2, answered_at = coalesce(answered_at, ?3), ended_at = CASE WHEN answer = 'yes' THEN ?3 END
     WHERE id = ?4 AND org_id = ?5 AND model_id = ?6 AND ended_at IS NULL AND until >= ?7 AND (answer IS NULL OR (answer = 'yes' AND ?1 = 'no')) RETURNING ended_at`,
  ).bind(input.answer, input.note, Date.now(), text(input.id, "The question", 100), link.org_id, link.model_id, link.today).first<{ ended_at: number | null }>();
  if (!saved) throw new Refuse(409, "That was already answered, or your agency took it back. Load the page again.");
  const did = saved.ended_at ? "took back their yes to a use of their image" : `said ${input.answer} to a use of their image`;
  await env.DB.batch([
    env.DB.prepare("INSERT INTO activity (id, org_id, user_id, action, subject, subject_id, created_at) VALUES (?, ?, NULL, ?, ?, ?, ?)").bind(newId(), link.org_id, saved.ended_at ? "yes to an image use taken back by the model" : `${input.answer} to an image use from the model`, link.name, link.model_id, Date.now()),
    notify(link.org_id, { kind: "answers", to: "write", text: `${link.name} ${did}.`, path: `models/${link.model_id}` }),
  ]);
}
