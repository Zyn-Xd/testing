import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { storeFile } from "../files/files";
import { day, text, whole } from "../input";
import type { ClaimState } from "../money/claim-states";
import { newId } from "../secrets";
import { notify } from "../team/notify";
import { untell } from "./news";
import type { AccountVisit } from "./visit";

/* Costs a model paid for work. The agency's side is in lib/platform/money/claims.ts. */

const MOST_WAITING = 50;
const ROWS = 200;
export type OwnCost = { id: string; what: string; job: string | null; amount: number; spent_on: string; state: ClaimState; reply: string; paid_on: string | null; file_id: string | null };

export async function ownCosts({ org_id, model_id }: AccountVisit) {
  const [costs, jobs] = await env.DB.batch<unknown>([
    env.DB.prepare(`SELECT x.id, x.what, j.title AS job, x.amount, x.spent_on, x.state, x.reply, x.paid_on, x.file_id FROM model_claims x LEFT JOIN jobs j ON j.id = x.job_id WHERE x.org_id = ? AND x.model_id = ? ORDER BY x.spent_on DESC, x.created_at DESC LIMIT ${ROWS}`).bind(org_id, model_id),
    env.DB.prepare(`SELECT j.id, j.title AS name ${THEIR_JOBS} ORDER BY j.starts_on DESC, j.id LIMIT 60`).bind(org_id, model_id),
  ]);
  return { costs: costs.results as OwnCost[], jobs: jobs.results as { id: string; name: string }[] };
}
// Only work they already know about.
const THEIR_JOBS = "FROM jobs j JOIN job_models jm ON jm.job_id = j.id WHERE j.org_id = ? AND jm.model_id = ? AND j.status IN ('confirmed', 'done')";

export async function sendCost(visit: AccountVisit, form: FormData) {
  const { org_id, model_id, user, today } = visit;
  const what = text(form.get("what"), "What it was for", 200);
  const amount = whole(Number(form.get("amount")), "The amount (in pence)", 1, 100_000_000);
  const spent = day(form.get("spent_on"), "The day you paid") as string;
  if (spent > today) throw new Refuse(400, "The day you paid is in the future.");
  const job = form.get("job_id") || null;
  if (job && !(await env.DB.prepare(`SELECT 1 AS found ${THEIR_JOBS} AND j.id = ?`).bind(org_id, model_id, job).first())) throw new Refuse(404, "That job isn’t one of yours.");
  const receipt = form.get("file");
  let file: string | null = null;
  if (receipt instanceof File && receipt.size) {
    form.set("kind", "Receipt or invoice");
    form.delete("expires_on");
    file = await storeFile({ orgId: org_id, column: "model_id", recordId: model_id, userId: user.id, money: 1, byModel: 1 }, form);
  }
  const id = newId();
  const [made] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO model_claims (id, org_id, model_id, job_id, file_id, what, amount, spent_on, created_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9
       WHERE (SELECT count(*) FROM model_claims WHERE model_id = ?3 AND state = 'waiting') < ${MOST_WAITING} RETURNING id`,
    ).bind(id, org_id, model_id, job, file, what, amount, spent, Date.now()),
    // A receipt without its cost would never be seen again.
    env.DB.prepare("DELETE FROM files WHERE id = ? AND org_id = ? AND NOT EXISTS (SELECT 1 FROM model_claims WHERE id = ?)").bind(file, org_id, id),
  ]);
  if (!made.results.length) throw new Refuse(409, `You have ${MOST_WAITING} costs waiting for an answer. Ask your agency to look at those first.`);
  await notify(org_id, { to: "money", text: `${visit.name} asks you to pay back a cost: ${what}`, path: "money/claims" }).run();
  return id;
}

/** They can take a cost back until it has been answered. */
export async function takeBackCost({ org_id, model_id }: AccountVisit, id: string) {
  const [, gone] = await env.DB.batch([
    env.DB.prepare("DELETE FROM files WHERE org_id = ?1 AND id = (SELECT file_id FROM model_claims WHERE id = ?2 AND org_id = ?1 AND model_id = ?3 AND state = 'waiting')").bind(org_id, id, model_id),
    env.DB.prepare("DELETE FROM model_claims WHERE id = ? AND org_id = ? AND model_id = ? AND state = 'waiting' RETURNING id").bind(id, org_id, model_id),
    untell(org_id, id),
  ]);
  if (!gone.results.length) throw new Refuse(409, "Your agency has answered this one, so it can’t be taken back.");
}
