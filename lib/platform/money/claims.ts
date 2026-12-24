import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { loggedIfChanged } from "../castings/save";
import { day, type Input, oneOf, text } from "../input";
import { tellModel, untell } from "../me/news";
import { newId } from "../secrets";
import type { Member } from "../types";
import { change } from "./change";
import type { ClaimState } from "./claim-states";
import { PAGE } from "./documents";
import { todayFor } from "./settings";
import { expenseCategories } from "./types";

/* The agency's side of costs that models ask to have paid back. The model's side is in lib/platform/me/costs.ts. */

export type Claim = { id: string; model_id: string; model: string; job_id: string | null; job: string | null; client: string | null; file_id: string | null; what: string; amount: number; spent_on: string; state: ClaimState; reply: string; paid_on: string | null; rebill: number };

/** Ones still to deal with come oldest first, and settled ones newest first. */
export async function listClaims(orgId: string, state: ClaimState, page: number) {
  const order = state === "waiting" || state === "agreed" ? "x.spent_on, x.id" : "x.spent_on DESC, x.id";
  const [rows, sums] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare(
      `SELECT x.id, x.model_id, m.name AS model, x.job_id, j.title AS job, c.name AS client, x.file_id, x.what, x.amount, x.spent_on, x.state, x.reply, x.paid_on, coalesce(e.rebill, 0) AS rebill
       FROM model_claims x JOIN models m ON m.id = x.model_id LEFT JOIN jobs j ON j.id = x.job_id LEFT JOIN clients c ON c.id = j.client_id LEFT JOIN money_expenses e ON e.id = x.expense_id
       WHERE x.org_id = ? AND x.state = ? ORDER BY ${order} LIMIT ? OFFSET ?`,
    ).bind(orgId, state, PAGE + 1, (page - 1) * PAGE),
    env.DB.prepare("SELECT state, count(*) AS count, sum(amount) AS amount FROM model_claims WHERE org_id = ? GROUP BY state").bind(orgId),
  ]);
  return { rows: rows.results.slice(0, PAGE) as Claim[], more: rows.results.length > PAGE, sums: sums.results as { state: ClaimState; count: number; amount: number }[] };
}

type Found = { id: string; model_id: string; model: string; what: string; spent_on: string; client_id: string | null };
async function find(orgId: string, id: string) {
  const found = await env.DB.prepare("SELECT x.id, x.model_id, m.name AS model, x.what, x.spent_on, j.client_id FROM model_claims x JOIN models m ON m.id = x.model_id LEFT JOIN jobs j ON j.id = x.job_id WHERE x.id = ? AND x.org_id = ?").bind(id, orgId).first<Found>();
  if (!found) throw new Refuse(404, "That cost doesn’t exist, or the model took it back.");
  return found;
}

const steps = ["agree", "refuse", "paid", "back"] as const;
/** What each step says in the history when it worked. */
const said = { agree: "agreed to pay back a cost of", refuse: "refused a cost of", paid: "paid back a cost of", back: "opened again a cost of" } as const;

/** Moves a claim one step. Each statement only works from the right state, so two people answering at once can't both succeed. */
export async function moveClaim(member: Member, id: string, input: Input) {
  const { org } = member;
  const step = oneOf(input.step, steps, "What to do");
  const claim = await find(org.id, id);
  const done = await change<{ id: string }>([...stepFor[step](member, claim, input), loggedIfChanged(member, said[step], claim.model, claim.model_id)]);
  // The statement that moves the claim is always the last of its step, just before the line of history.
  if (!done.at(-2)?.results.length) throw new Refuse(409, "Someone else has already dealt with this. Reload the page to see where it stands.");
  await env.DB.batch([
    untell(org.id, id),
    ...(step === "back" ? [] : [tellModel(org.id, claim.model_id, news[step](claim), "costs", id)]),
  ]);
}
const news = {
  agree: ({ what }: Found) => `Your agency will pay you back for: ${what}`,
  refuse: ({ what }: Found) => `Your agency said no to a cost: ${what}`,
  paid: ({ what }: Found) => `You’ve been paid back for: ${what}`,
};

const stepFor = {
  agree({ org }: Member, claim: Found, input: Input) {
    const category = oneOf(input.category, expenseCategories, "The category");
    const rebill = input.rebill === "on" || input.rebill === true;
    if (rebill && !claim.client_id) throw new Refuse(400, "There’s no client to charge. The cost isn’t for a booking with a client.");
    const expense = newId();
    const now = Date.now();
    // The expense outlives the model's record, so it doesn't name them. The claim does.
    return [
      env.DB.prepare(
        `INSERT INTO money_expenses (id, org_id, spent_on, category, supplier, description, amount, rebill, client_id, job_id, created_at, updated_at)
         SELECT ?1, x.org_id, x.spent_on, ?4, 'A model', x.what, x.amount, ?5, j.client_id, x.job_id, ?6, ?6 FROM model_claims x LEFT JOIN jobs j ON j.id = x.job_id WHERE x.id = ?2 AND x.org_id = ?3 AND x.state = 'waiting'`,
      ).bind(expense, claim.id, org.id, category, rebill ? 1 : 0, now),
      env.DB.prepare("UPDATE model_claims SET state = 'agreed', reply = '', expense_id = ?1 WHERE id = ?2 AND org_id = ?3 AND state = 'waiting' RETURNING id").bind(expense, claim.id, org.id),
    ];
  },
  refuse({ org }: Member, claim: Found, input: Input) {
    return [env.DB.prepare("UPDATE model_claims SET state = 'refused', reply = ? WHERE id = ? AND org_id = ? AND state = 'waiting' RETURNING id").bind(text(input.reply, "Why not", 300), claim.id, org.id)];
  },
  paid({ org }: Member, claim: Found, input: Input) {
    const on = day(input.paid_on, "The day it was paid") as string;
    if (on > todayFor(org)) throw new Refuse(400, "The date is in the future. Record money once it has moved.");
    if (on < claim.spent_on) throw new Refuse(400, "The date is before the money was spent.");
    return [env.DB.prepare("UPDATE model_claims SET state = 'paid', paid_on = ? WHERE id = ? AND org_id = ? AND state = 'agreed' RETURNING id").bind(on, claim.id, org.id)];
  },
  /** Undoes the last answer. The expense goes too, unless it's on an invoice, which the database refuses. */
  back({ org }: Member, claim: Found) {
    return [
      env.DB.prepare("DELETE FROM money_expenses WHERE org_id = ?1 AND id = (SELECT expense_id FROM model_claims WHERE id = ?2 AND org_id = ?1 AND state <> 'waiting')").bind(org.id, claim.id),
      env.DB.prepare("UPDATE model_claims SET state = 'waiting', reply = '', paid_on = NULL, expense_id = NULL WHERE id = ? AND org_id = ? AND state <> 'waiting' RETURNING id").bind(claim.id, org.id),
    ];
  },
};
