import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { datesText } from "../bookings/days";
import { answerMemo } from "../bookings/memos";
import { type Input, oneOf, text } from "../input";
import { notify } from "../team/notify";
import { answerConsent } from "./consents";
import { needLink } from "./own-page";

/* What models answer on their own page. */

export type Reply = { answer: "yes" | "no"; note: string };
const readReply = (input: Input): Reply => ({ answer: oneOf(input.answer, ["yes", "no"] as const, "Your answer"), note: text(input.note, "Your note", 300, false) });

/** Saves whether a model can do a job. Only jobs their page shows, and staff are told. */
async function answerJob(token: string, input: Input) {
  const link = await needLink(token);
  const { answer, note } = readReply(input);
  const job = await env.DB.prepare(
    `INSERT INTO job_replies (job_id, model_id, org_id, answer, note, starts_on, ends_on, answered_at)
     SELECT j.id, jm.model_id, j.org_id, ?1, ?2, j.starts_on, j.ends_on, ?3 FROM jobs j JOIN job_models jm ON jm.job_id = j.id AND jm.org_id = j.org_id
     WHERE j.id = ?4 AND j.org_id = ?5 AND jm.model_id = ?6 AND j.status IN ('option', 'confirmed') AND coalesce(j.ends_on, j.starts_on) >= ?7
     ON CONFLICT (job_id, model_id) DO UPDATE SET answer = excluded.answer, note = excluded.note, starts_on = excluded.starts_on, ends_on = excluded.ends_on, answered_at = excluded.answered_at RETURNING job_id, starts_on, ends_on`,
  ).bind(answer, note, Date.now(), text(input.id, "The job", 100), link.org_id, link.model_id, link.today).first<{ job_id: string; starts_on: string; ends_on: string | null }>();
  if (!job) throw new Refuse(404, "That job isn’t on your page any more.");
  await notify(link.org_id, { kind: "answers", to: "write", text: `${link.name} said ${answer === "yes" ? "yes" : "they can’t work"}, ${datesText(job.starts_on, job.ends_on)}${note && `: ${note}`}`, path: `bookings/${job.job_id}` }).run();
}

/** Saves whether a model can come to a casting they were invited to, while it is open. */
async function answerCasting(token: string, input: Input) {
  const link = await needLink(token);
  const { answer, note } = readReply(input);
  const saved = await env.DB.prepare(
    `UPDATE casting_invites SET answer = ?1, note = ?2, answered_at = ?3 WHERE person_id = ?4 AND org_id = ?5
     AND EXISTS (SELECT 1 FROM casting_people p JOIN castings c ON c.id = p.casting_id WHERE p.id = ?4 AND p.model_id = ?6 AND p.stage <> 'passed' AND c.status = 'open') RETURNING person_id`,
  ).bind(answer, note, Date.now(), text(input.id, "The casting", 100), link.org_id, link.model_id).first();
  if (!saved) throw new Refuse(404, "That casting isn’t on your page any more.");
  const casting = await env.DB.prepare("SELECT c.id, c.title FROM casting_people p JOIN castings c ON c.id = p.casting_id WHERE p.id = ?").bind(input.id).first<{ id: string; title: string }>();
  if (casting) await notify(link.org_id, { kind: "answers", to: "write", text: `${link.name} ${answer === "yes" ? "can" : "can’t"} come to ${casting.title}${note && `: ${note}`}`, path: `castings/${casting.id}` }).run();
}

export function answerFromPage(token: string, input: Input) {
  if (input.about === "casting") return answerCasting(token, input);
  if (input.about === "memo") return answerMemo(token, { ...input, ...readReply(input) });
  if (input.about === "consent") return answerConsent(token, { id: input.id, ...readReply(input) });
  return answerJob(token, input);
}
