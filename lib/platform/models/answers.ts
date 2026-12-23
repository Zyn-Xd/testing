import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { datesText } from "../bookings/days";
import { type Input, oneOf, text } from "../input";
import { notify } from "../team/notify";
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
  await notify(link.org_id, { to: "write", text: `${link.name} said ${answer === "yes" ? "yes" : "they can’t work"}, ${datesText(job.starts_on, job.ends_on)}${note && `: ${note}`}`, path: `bookings/${job.job_id}` }).run();
}

export async function answerFromPage(token: string, input: Input) {
  await answerJob(token, input);
}
