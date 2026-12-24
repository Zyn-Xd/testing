import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { writeCsv } from "../clients/csv";
import { day, type Input, items, object, text, whole } from "../input";
import { getAccess } from "../me/access";
import { moneyText } from "../money";
import { logged } from "../orgs";
import { newId } from "../secrets";
import { notify } from "../team/notify";
import { mustHaveChanged } from "../team/save";
import type { Member } from "../types";
import { getApproval, mustBeApproved } from "./approval";
import { MASK } from "./bank";
import type { MaskedBank } from "./bank-rules";
import { change } from "./change";
import { PAGE } from "./documents";
import { type ModelTotals, readyToPay, stillOwed, totalsOf } from "./payouts";
import { todayFor } from "./settings";

/* Paying several models at once. A run is a list until it's marked as paid, which makes the same records as paying each by hand. */

export const MOST_LINES = 200;
/** Banks cut references at about this length. */
export const REFERENCE = 18;

export type Run = { id: string; reference: string; state: "draft" | "paid"; paid_on: string | null; version: number; updated_at: number; saved_by: string | null; approved_by: string | null; approved_version: number | null; approved_at: number | null };
export type RunLine = { id: string; model_id: string | null; model_name: string; amount: number; payout_id: string | null; bank: MaskedBank | null; owed: number; ready: number };
export type Owed = { id: string; name: string; owed: number; ready: number; bank: MaskedBank | null; drafts: number };

type BankColumns = { [K in keyof MaskedBank]: MaskedBank[K] | null };
const bankOf = ({ holder, abroad, ends, changed_by, changed_at }: BankColumns) => (holder === null ? null : ({ holder, abroad, ends, changed_by, changed_at } as MaskedBank));

/** Everyone who is owed something, those whose clients have paid first. `drafts` counts the other draft runs they are on. */
export async function owedModels(orgId: string, exceptRun = "") {
  const { results } = await env.DB.prepare(
    `SELECT t.*, ${MASK}, (SELECT count(*) FROM pay_run_lines l JOIN pay_runs r ON r.id = l.run_id WHERE l.model_id = t.id AND r.state = 'draft' AND r.id <> ?) AS drafts
     FROM (${totalsOf}) t LEFT JOIN pay_details p ON p.model_id = t.id WHERE t.earned - t.paid_out - t.charged > 0 ORDER BY min(t.ready, t.earned) - t.paid_out - t.charged <= 0, t.name, t.id LIMIT ${MOST_LINES + 1}`,
  ).bind(exceptRun, orgId).all<ModelTotals & BankColumns & { drafts: number }>();
  return { rows: results.slice(0, MOST_LINES).map((row): Owed => ({ id: row.id, name: row.name, owed: stillOwed(row), ready: readyToPay(row), bank: bankOf(row), drafts: row.drafts })), more: results.length > MOST_LINES };
}

export type RunRow = Pick<Run, "id" | "reference" | "state" | "paid_on"> & { approved: number; people: number; total: number };
export async function listRuns(orgId: string, page: number) {
  const { results } = await env.DB.prepare(
    `SELECT r.id, r.reference, r.state, r.paid_on, r.approved_version IS r.version AS approved, (SELECT count(*) FROM pay_run_lines l WHERE l.run_id = r.id) AS people, (SELECT coalesce(sum(amount), 0) FROM pay_run_lines l WHERE l.run_id = r.id) AS total
     FROM pay_runs r WHERE r.org_id = ? ORDER BY r.state, r.created_at DESC, r.id LIMIT ? OFFSET ?`,
  ).bind(orgId, PAGE + 1, (page - 1) * PAGE).all<RunRow>();
  return { rows: results.slice(0, PAGE), more: results.length > PAGE };
}

export async function getRun(orgId: string, id: string) {
  const run = await env.DB.prepare("SELECT r.id, r.reference, r.state, r.paid_on, r.version, r.updated_at, r.saved_by, r.approved_by, r.approved_version, r.approved_at, (SELECT name FROM users WHERE id = r.saved_by) AS saver, (SELECT name FROM users WHERE id = r.approved_by) AS approver FROM pay_runs r WHERE r.id = ? AND r.org_id = ?").bind(id, orgId).first<Run & { saver: string | null; approver: string | null }>();
  if (!run) throw new Refuse(404, "That pay run doesn’t exist.");
  const [lines, sums] = await Promise.all([
    env.DB.prepare(`SELECT l.id, l.model_id, l.model_name, l.amount, l.payout_id, ${MASK} FROM pay_run_lines l LEFT JOIN pay_details p ON p.model_id = l.model_id WHERE l.run_id = ? AND l.org_id = ? ORDER BY l.model_name, l.id`).bind(id, orgId).all<Omit<RunLine, "bank" | "owed" | "ready"> & BankColumns>(),
    env.DB.prepare(`${totalsOf} AND m.id IN (SELECT model_id FROM pay_run_lines WHERE run_id = ?)`).bind(orgId, id).all<ModelTotals>(),
  ]);
  return {
    run,
    lines: lines.results.map((row): RunLine => {
      const now = sums.results.find((sum) => sum.id === row.model_id);
      return { id: row.id, model_id: row.model_id, model_name: row.model_name, amount: row.amount, payout_id: row.payout_id, bank: bankOf(row), owed: now ? stillOwed(now) : 0, ready: now ? readyToPay(now) : 0 };
    }),
  };
}

/** Reads the people and amounts, and refuses any that is more than that model is owed today. */
async function readLines({ org }: Member, input: Input) {
  const wanted = items(input.lines, "models", MOST_LINES).map((value) => {
    const { model_id, amount } = object(value);
    return { model_id: text(model_id, "The model", 60), amount: whole(amount, "The amount (in pence)", 1, 100_000_000_000) };
  });
  if (!wanted.length) throw new Refuse(400, "Choose at least one model to pay.");
  if (new Set(wanted.map((line) => line.model_id)).size < wanted.length) throw new Refuse(400, "A model can only be on a pay run once.");
  const { results } = await env.DB.prepare(`${totalsOf} AND m.id IN (SELECT value FROM json_each(?))`).bind(org.id, JSON.stringify(wanted.map((line) => line.model_id))).all<ModelTotals>();
  return wanted.map((line) => {
    const now = results.find((sum) => sum.id === line.model_id);
    if (!now) throw new Refuse(404, "That model doesn’t exist.");
    if (line.amount > stillOwed(now)) throw new Refuse(409, `${now.name} is owed ${moneyText(Math.max(stillOwed(now), 0), org.currency)}, and this would pay them more.`);
    return { ...line, id: newId(), model_name: now.name };
  });
}
const insertLines = (orgId: string, runId: string, lines: unknown[]) =>
  env.DB.prepare("INSERT INTO pay_run_lines (id, org_id, run_id, model_id, model_name, amount) SELECT value ->> 'id', ?1, ?2, value ->> 'model_id', value ->> 'model_name', value ->> 'amount' FROM json_each(?3)").bind(orgId, runId, JSON.stringify(lines));
const versionOf = (input: Input) => whole(input.version, "The version", 1, Number.MAX_SAFE_INTEGER - 1);

/** Tells the others that a run is ready for one of them to look at, while runs need a second person. */
const askOthers = async ({ org, user }: Member, id: string, reference: string) =>
  (await getApproval(org.id)).needed ? [notify(org.id, { to: "money", except: user.id, text: `${user.name} saved the pay run ${reference}. It needs a second person’s approval`, path: `money/runs/${id}` })] : [];

export async function addRun(member: Member, input: Input) {
  const reference = text(input.reference, "The reference", REFERENCE);
  const lines = await readLines(member, input);
  const [id, now] = [newId(), Date.now()];
  await change([
    env.DB.prepare("INSERT INTO pay_runs (id, org_id, reference, created_at, updated_at, saved_by) VALUES (?, ?, ?, ?, ?, ?)").bind(id, member.org.id, reference, now, now, member.user.id),
    insertLines(member.org.id, id, lines),
    logged(member, "started a pay run", reference, id),
    ...(await askOthers(member, id, reference)),
  ]);
  return id;
}

/** `updated_at` moves too: the page points out bank details that changed after it. */
export async function saveRun(member: Member, id: string, input: Input) {
  const { run } = await getRun(member.org.id, id);
  if (run.state !== "draft") throw new Refuse(409, "This pay run is already marked as paid.");
  const reference = text(input.reference, "The reference", REFERENCE);
  const lines = await readLines(member, input);
  await change([
    env.DB.prepare("UPDATE pay_runs SET reference = ?, version = version + 1, updated_at = ?, saved_by = ? WHERE id = ? AND org_id = ? AND state = 'draft' AND version = ?").bind(reference, Date.now(), member.user.id, id, member.org.id, versionOf(input)),
    mustHaveChanged(),
    env.DB.prepare("DELETE FROM pay_run_lines WHERE run_id = ? AND org_id = ?").bind(id, member.org.id),
    insertLines(member.org.id, id, lines),
    logged(member, "changed a pay run", reference, id),
    ...(await askOthers(member, id, reference)),
  ]);
  return id;
}

export async function deleteRun(member: Member, id: string) {
  const { run } = await getRun(member.org.id, id);
  await change([
    env.DB.prepare("DELETE FROM pay_runs WHERE id = ? AND org_id = ?").bind(id, member.org.id),
    mustHaveChanged(),
    logged(member, "deleted a draft pay run", run.reference),
  ]);
}

/**
 * Records every payment and marks the run, or does none of it. The version makes the second of two presses fail,
 * and money_payouts has its own rule that stops anyone being paid more than they are owed.
 */
export async function payRun(member: Member, id: string, input: Input) {
  const { org } = member;
  const { run, lines } = await getRun(org.id, id);
  if (run.state !== "draft") throw new Refuse(409, "This pay run is already marked as paid.");
  const paidOn = day(input.paid_on, "The date") as string;
  if (paidOn > todayFor(org)) throw new Refuse(400, "The date is in the future. Record money once it has moved.");
  const over = lines.filter((line) => line.amount > line.owed);
  if (over.length) throw new Refuse(409, `Less is owed now than when you saved this, to ${over.slice(0, 5).map((line) => line.model_name).join(", ")}${over.length > 5 ? ` and ${over.length - 5} more` : ""}. Change the run first.`);
  await mustBeApproved(org.id, run, lines);
  const { pay } = await getAccess(org.id);
  const now = Date.now();
  const news = lines.map((line) => ({ model: line.model_id, about: line.id, text: `A payment to you was recorded: ${moneyText(line.amount, org.currency)}` }));
  await change([
    // A line and its payment share an id, so a line can't be paid twice.
    env.DB.prepare(
      `INSERT INTO money_payouts (id, org_id, model_id, model_name, amount, paid_on, note, created_at)
       SELECT l.id, l.org_id, l.model_id, l.model_name, l.amount, ?1, r.reference, ?2 FROM pay_run_lines l JOIN pay_runs r ON r.id = l.run_id WHERE r.id = ?3 AND r.org_id = ?4 AND r.state = 'draft' AND r.version = ?5`,
    ).bind(paidOn, now, id, org.id, versionOf(input)),
    mustHaveChanged(),
    env.DB.prepare("UPDATE pay_run_lines SET payout_id = id WHERE run_id = ? AND org_id = ?").bind(id, org.id),
    env.DB.prepare("UPDATE pay_runs SET state = 'paid', paid_on = ?, version = version + 1, updated_at = ? WHERE id = ? AND org_id = ? AND state = 'draft'").bind(paidOn, now, id, org.id),
    mustHaveChanged(),
    ...(pay
      ? [env.DB.prepare(
          `INSERT INTO model_news (id, org_id, model_id, about, text, path, created_at) SELECT lower(hex(randomblob(16))), ?1, value ->> 'model', value ->> 'about', value ->> 'text', 'pay', ?2 FROM json_each(?3)
           WHERE EXISTS (SELECT 1 FROM model_accounts a WHERE a.org_id = ?1 AND a.model_id = value ->> 'model')`,
        ).bind(org.id, now, JSON.stringify(news))]
      : []),
    logged(member, "marked a pay run as paid", run.reference, id),
  ]);
}

/** Takes back the payments this run made, the same as deleting each by hand, and makes it a draft again. */
export async function undoRun(member: Member, id: string, input: Input) {
  const orgId = member.org.id;
  const { run, lines } = await getRun(orgId, id);
  if (run.state !== "paid") throw new Refuse(409, "This pay run isn’t marked as paid.");
  if (lines.some((line) => !line.model_id)) throw new Refuse(409, "Someone on this run has been erased since, and the record of paying them has to stay. Delete the others’ payments one by one instead.");
  await change([
    env.DB.prepare("UPDATE pay_runs SET state = 'draft', paid_on = NULL, version = version + 1, updated_at = ? WHERE id = ? AND org_id = ? AND state = 'paid' AND version = ? AND NOT EXISTS (SELECT 1 FROM pay_run_lines l WHERE l.run_id = pay_runs.id AND l.model_id IS NULL)").bind(Date.now(), id, orgId, versionOf(input)),
    mustHaveChanged(),
    env.DB.prepare("DELETE FROM model_news WHERE org_id = ?1 AND about IN (SELECT payout_id FROM pay_run_lines WHERE run_id = ?2 AND org_id = ?1)").bind(orgId, id),
    env.DB.prepare("DELETE FROM money_payouts WHERE org_id = ?1 AND id IN (SELECT payout_id FROM pay_run_lines WHERE run_id = ?2 AND org_id = ?1)").bind(orgId, id),
    logged(member, "undid a pay run, deleting its payments", run.reference, id),
  ]);
}

/** For the bank. It holds full account numbers, so taking it is written in the history first. */
export async function runCsv(member: Member, id: string) {
  const { run, lines } = await getRun(member.org.id, id);
  await mustBeApproved(member.org.id, run, lines);
  const { results } = await env.DB.prepare(
    `SELECT l.model_name, l.amount, coalesce(p.holder, '') AS holder, coalesce(p.sort_code, '') AS sort_code, coalesce(p.account_number, '') AS account_number, coalesce(p.iban, '') AS iban, coalesce(p.bic, '') AS bic
     FROM pay_run_lines l LEFT JOIN pay_details p ON p.model_id = l.model_id WHERE l.run_id = ? AND l.org_id = ? ORDER BY l.model_name, l.id`,
  ).bind(id, member.org.id).all<Record<"model_name" | "holder" | "sort_code" | "account_number" | "iban" | "bic", string> & { amount: number }>();
  await logged(member, "downloaded the bank details on a pay run", run.reference, id).run();
  return writeCsv([
    ["Model", "Account name", "Sort code", "Account number", "IBAN", "BIC", "Amount", "Currency", "Reference"],
    ...results.map((row) => [row.model_name, row.holder, row.sort_code, row.account_number, row.iban, row.bic, (row.amount / 100).toFixed(2), member.org.currency, run.reference]),
  ]);
}
