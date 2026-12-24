import { env, type Statement } from "../../server/env";
import { Refuse } from "../../server/http";
import { getCore } from "../core";
import { type Input, text } from "../input";
import { tellModel } from "../me/news";
import type { AccountVisit } from "../me/visit";
import { logged } from "../orgs";
import { newId } from "../secrets";
import { notify } from "../team/notify";
import { mustHaveChanged, save } from "../team/save";
import type { Member } from "../types";
import { type Bank, type MaskedBank, readBankText } from "./bank-rules";

/*
 * Where models are paid. Full numbers leave the database in two places only: showBank here, and the bank spreadsheet in pay-runs.ts.
 * Both leave a line in the history. Nothing here puts a number, or part of one, into history, notices or news.
 */

export const MASK = "p.holder, p.iban <> '' AS abroad, substr(CASE p.iban WHEN '' THEN p.account_number ELSE p.iban END, -4) AS ends, p.changed_by, p.changed_at";
export const maskedBank = (orgId: string, modelId: string) => env.DB.prepare(`SELECT ${MASK} FROM pay_details p WHERE p.model_id = ? AND p.org_id = ?`).bind(modelId, orgId).first<MaskedBank>();
const fullBank = (orgId: string, modelId: string) => env.DB.prepare("SELECT holder, sort_code, account_number, iban, bic FROM pay_details WHERE model_id = ? AND org_id = ?").bind(modelId, orgId).first<Bank>();

function read(input: Input): Bank {
  const found = readBankText({
    holder: text(input.holder, "The name on the account", 70),
    sort_code: text(input.sort_code, "The sort code", 20, false),
    account_number: text(input.account_number, "The account number", 20, false),
    iban: text(input.iban, "The IBAN", 60, false),
    bic: text(input.bic, "The BIC", 20, false),
  });
  if (typeof found === "string") throw new Refuse(400, found);
  return found;
}

/** Does nothing when they are the same as before, so pressing Save twice doesn't look like a change. */
async function put(orgId: string, modelId: string, by: "agency" | "model", input: Input, also: Statement[]) {
  const bank = read(input);
  const now = await fullBank(orgId, modelId);
  if (now && (Object.keys(bank) as (keyof Bank)[]).every((key) => bank[key] === now[key])) return;
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO pay_details (model_id, org_id, holder, sort_code, account_number, iban, bic, changed_by, changed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (model_id) DO UPDATE SET holder = excluded.holder, sort_code = excluded.sort_code, account_number = excluded.account_number, iban = excluded.iban, bic = excluded.bic, changed_by = excluded.changed_by, changed_at = excluded.changed_at`,
    ).bind(modelId, orgId, bank.holder, bank.sort_code, bank.account_number, bank.iban, bank.bic, by, Date.now()),
    ...also,
  ]);
}
const remove = (orgId: string, modelId: string, also: Statement[]) =>
  save([env.DB.prepare("DELETE FROM pay_details WHERE model_id = ? AND org_id = ?").bind(modelId, orgId), mustHaveChanged(), ...also], "There are no bank details to delete.");

export async function saveBank(member: Member, modelId: string, input: Input) {
  const model = await getCore("models", member.org.id, modelId);
  await put(member.org.id, model.id, "agency", input, [
    logged(member, "changed the bank details of", model.name, model.id),
    tellModel(member.org.id, model.id, "Your agency changed the bank account they pay you into. If you didn’t ask for that, tell them.", "bank"),
  ]);
}
export async function removeBank(member: Member, modelId: string) {
  const model = await getCore("models", member.org.id, modelId);
  await remove(member.org.id, model.id, [logged(member, "deleted the bank details of", model.name, model.id)]);
}
/** The history line is saved first. Without it, nothing is shown. */
export async function showBank(member: Member, modelId: string) {
  const model = await getCore("models", member.org.id, modelId);
  const bank = await fullBank(member.org.id, model.id);
  if (!bank) throw new Refuse(404, "There are no bank details for this model.");
  await logged(member, "looked at the bank details of", model.name, model.id).run();
  return bank;
}

/* The model's own side. */

const told = ({ org_id, model_id, name, user }: AccountVisit, action: string, notice: string) => [
  env.DB.prepare("INSERT INTO activity (id, org_id, user_id, action, subject, subject_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(newId(), org_id, user.id, action, name, model_id, Date.now()),
  // It begins with their name and points at them, which is how erase.ts finds it.
  notify(org_id, { to: "money", text: `${name} ${notice}`, path: `money/models/${model_id}` }),
];
export const saveOwnBank = (visit: AccountVisit, input: Input) =>
  put(visit.org_id, visit.model_id, "model", input, told(visit, "changed, from their account, the bank details of", "changed their bank details. Phone or see them to check it was really them before you pay."));
export const removeOwnBank = (visit: AccountVisit) => remove(visit.org_id, visit.model_id, told(visit, "deleted, from their account, the bank details of", "deleted their bank details."));
