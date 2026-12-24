import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { type Input, text, whole } from "../input";
import { tellModel } from "../me/news";
import type { Visit } from "../me/visit";
import { getSettings } from "../money/settings";
import { newId } from "../secrets";
import { notify } from "../team/notify";
import type { Member } from "../types";
import { columnOn } from "./day-times";
import { addDays } from "./days";
import type { Memo, MemoState, SentMemo } from "./memo";
import { saveChange } from "./save";

/* Deal memos: a plain summary of one job for one model, with the pay, to agree to before the work. They show fees, so staff need the `money` permission. */

type Now = Omit<Memo, "currency" | "commission" | "work" | "hours" | "expenses" | "pay_days" | "other" | "starts_on"> & { model_id: string; name: string; model_status: string; status: string; starts_on: string | null };
const nowSql = `SELECT jm.model_id, m.name, m.status AS model_status, j.status, j.title, coalesce(c.name, '') AS client, j.starts_on, j.ends_on, jm.fee,
  ${columnOn("location", "j.starts_on")} AS location, ${columnOn("call_time", "j.starts_on")} AS call_time, coalesce(d.usage_media, '') AS usage_media, coalesce(d.usage_territory, '') AS usage_territory, coalesce(d.usage_length, '') AS usage_length, d.usage_until
  FROM job_models jm JOIN jobs j ON j.id = jm.job_id AND j.org_id = jm.org_id JOIN models m ON m.id = jm.model_id AND m.org_id = jm.org_id LEFT JOIN clients c ON c.id = j.client_id AND c.org_id = j.org_id LEFT JOIN booking_details d ON d.job_id = j.id
  WHERE jm.org_id = ? AND jm.job_id = ?`;

type Row = { id: string; model_id: string; body: string; sent_at: number; sent_by: string; answer: "yes" | "no" | null; note: string; answered_at: number | null; withdrawn_at: number | null };
const stateOf = (row: Row): MemoState => (row.withdrawn_at ? "withdrawn" : (row.answer ?? "waiting"));
const toMemo = ({ body, withdrawn_at, answer, ...row }: Row): SentMemo => ({ ...row, memo: JSON.parse(body) as Memo, state: stateOf({ body, withdrawn_at, answer, ...row }) });

/** Everyone on a booking as it is now, with every memo they were sent, newest first. */
export async function bookingMemos(orgId: string, jobId: string) {
  const job = await getCore("jobs", orgId, jobId);
  const [people, sent, settings] = await Promise.all([
    env.DB.prepare(`${nowSql} ORDER BY m.name, m.id`).bind(orgId, job.id).all<Now>(),
    env.DB.prepare("SELECT id, model_id, body, sent_at, sent_by, answer, note, answered_at, withdrawn_at FROM deal_memos WHERE org_id = ? AND job_id = ? ORDER BY sent_at DESC, rowid DESC LIMIT 300").bind(orgId, job.id).all<Row>(),
    getSettings(orgId),
  ]);
  const memos = sent.results.map(toMemo);
  return { job, commission: settings.commission, people: people.results.map((now) => ({ now, memos: memos.filter((memo) => memo.model_id === now.model_id) })) };
}

const MOST = 20;
/** Sends a new memo to one model. The one before it stops being open, but is kept. */
export async function sendMemo(member: Member, jobId: string, input: Input) {
  const { org, user } = member;
  const job = await getCore("jobs", org.id, jobId);
  const now = await env.DB.prepare(`${nowSql} AND jm.model_id = ?`).bind(org.id, job.id, text(input.model, "The model", 100)).first<Now>();
  if (!now) throw new Refuse(404, "That model isn’t on this booking.");
  if (job.status === "cancelled" || job.status === "done") throw new Refuse(409, "This booking is over, so there is nothing to agree to.");
  if (!now.starts_on) throw new Refuse(409, "Add the dates to the booking first.");
  if (now.model_status === "archived") throw new Refuse(409, "This model is archived.");
  const { model_id, name, model_status: _, status: __, starts_on: ___, ...copied } = now;
  const memo: Memo = {
    ...copied, starts_on: now.starts_on, currency: org.currency,
    commission: whole(input.commission, "The commission (in hundredths of a percent)", 0, 10_000),
    work: text(input.work, "What they’ll do", 1000), hours: text(input.hours, "The hours", 200), expenses: text(input.expenses, "The expenses", 500, false),
    pay_days: whole(input.pay_days, "The days until they’re paid", 0, 365), other: text(input.other, "Anything else", 1000, false),
  };
  const count = await env.DB.prepare("SELECT count(*) AS n FROM deal_memos WHERE job_id = ? AND model_id = ? AND org_id = ?").bind(job.id, model_id, org.id).first<{ n: number }>();
  if ((count?.n ?? 0) >= MOST) throw new Refuse(409, `A model can be sent up to ${MOST} memos for one booking.`);
  const id = newId();
  await saveChange({
    member, job, action: "Wrote a deal memo", detail: name,
    statements: [
      env.DB.prepare("UPDATE deal_memos SET withdrawn_at = ? WHERE job_id = ? AND model_id = ? AND org_id = ? AND withdrawn_at IS NULL AND answer IS NULL").bind(Date.now(), job.id, model_id, org.id),
      env.DB.prepare("INSERT INTO deal_memos (id, org_id, job_id, model_id, body, sent_at, sent_by) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(id, org.id, job.id, model_id, JSON.stringify(memo), Date.now(), user.name),
      tellModel(org.id, model_id, `A deal memo to answer: ${memo.title}`, `work#memo-${id}`),
    ],
  });
  return id;
}

/** Takes back a memo nobody has answered. One that was answered is a record, so it stays. */
export async function withdrawMemo(member: Member, jobId: string, id: string) {
  const job = await getCore("jobs", member.org.id, jobId);
  const found = await env.DB.prepare("SELECT d.answer, d.withdrawn_at, m.name FROM deal_memos d JOIN models m ON m.id = d.model_id WHERE d.id = ? AND d.job_id = ? AND d.org_id = ?").bind(id, job.id, member.org.id).first<{ answer: string | null; withdrawn_at: number | null; name: string }>();
  if (!found) throw new Refuse(404, "That memo doesn’t exist.");
  if (found.answer || found.withdrawn_at) throw new Refuse(409, "That memo has already been answered or taken back.");
  await saveChange({ member, job, action: "Took back a deal memo", detail: found.name, statements: [env.DB.prepare("UPDATE deal_memos SET withdrawn_at = ? WHERE id = ? AND org_id = ? AND answer IS NULL").bind(Date.now(), id, member.org.id)] });
}

/** How long after a job its memo can still be read on the model's page. */
const KEPT = 90;
export type OwnMemo = Pick<SentMemo, "id" | "memo" | "state" | "note">;
/** The newest memo for each of a model's jobs, for their private page. */
export async function ownMemos(orgId: string, modelId: string, today: string): Promise<OwnMemo[]> {
  const { results } = await env.DB.prepare(
    `SELECT d.id, d.model_id, d.body, d.sent_at, d.sent_by, d.answer, d.note, d.answered_at, d.withdrawn_at FROM deal_memos d JOIN jobs j ON j.id = d.job_id AND j.org_id = d.org_id JOIN job_models jm ON jm.job_id = d.job_id AND jm.model_id = d.model_id
     WHERE d.org_id = ? AND d.model_id = ? AND d.withdrawn_at IS NULL AND j.status <> 'cancelled' AND coalesce(j.ends_on, j.starts_on) >= ?
     AND NOT EXISTS (SELECT 1 FROM deal_memos n WHERE n.job_id = d.job_id AND n.model_id = d.model_id AND n.withdrawn_at IS NULL AND n.rowid > d.rowid) ORDER BY j.starts_on, d.id LIMIT 100`,
  ).bind(orgId, modelId, addDays(today, -KEPT)).all<Row>();
  return results.map(toMemo).map(({ id, memo, state, note }) => ({ id, memo, state, note }));
}

/** A model's answer from their own page. It counts once: after that the agency writes a new memo. */
export async function answerMemo(link: Visit, input: Input & { answer: "yes" | "no" }) {
  const note = text(input.note, "Your note", 300, false);
  const saved = await env.DB.prepare(
    `UPDATE deal_memos SET answer = ?1, note = ?2, answered_at = ?3 WHERE id = ?4 AND org_id = ?5 AND model_id = ?6 AND answer IS NULL AND withdrawn_at IS NULL
     AND EXISTS (SELECT 1 FROM jobs j JOIN job_models jm ON jm.job_id = j.id AND jm.model_id = ?6 WHERE j.id = deal_memos.job_id AND j.status IN ('enquiry', 'option', 'confirmed')) RETURNING job_id`,
  ).bind(input.answer, note, Date.now(), text(input.id, "The memo", 100), link.org_id, link.model_id).first<{ job_id: string }>();
  if (!saved) throw new Refuse(409, "This was already answered, or your agency has changed it. Load the page again.");
  await env.DB.batch([
    env.DB.prepare("INSERT INTO booking_history (id, org_id, job_id, user_id, action, detail, created_at) VALUES (?, ?, ?, NULL, ?, ?, ?)").bind(newId(), link.org_id, saved.job_id, input.answer === "yes" ? "Deal memo accepted by the model" : "Deal memo turned down by the model", link.name, Date.now()),
    notify(link.org_id, { kind: "answers", to: "write", text: `${link.name} ${input.answer === "yes" ? "accepted" : "turned down"} a deal memo${note && `: ${note}`}`, path: `bookings/${saved.job_id}` }),
  ]);
}
