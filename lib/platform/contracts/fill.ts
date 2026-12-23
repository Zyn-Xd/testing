import { env } from "../../server/env";
import { dayName } from "../../format";
import { moneyText } from "../money";
import type { Member } from "../types";
import { feesOk } from "./access";
import type { knownBlanks } from "./blanks";
import { todayIn } from "./dates";
import { blanksIn, cleanValue, type Values } from "./format";

type Source = { client_name: string | null; model_name: string | null; job_title: string | null; starts_on: string | null; ends_on: string | null; model_fee: number | null; job_fee: number | null };

/** What the workspace's own records say for each blank we know. Fees are only read for people who may see them. */
export async function known(member: Member, ids: { client: string | null; model: string | null; job: string | null }, endsOn: string | null): Promise<Values> {
  const { org } = member;
  const fees = feesOk(member) === 1;
  const row = await env.DB.prepare(
    `SELECT (SELECT name FROM clients WHERE id = ?2 AND org_id = ?1) AS client_name, (SELECT name FROM models WHERE id = ?3 AND org_id = ?1) AS model_name,
      j.title AS job_title, j.starts_on, j.ends_on,
      ${fees ? "(SELECT fee FROM job_models WHERE job_id = ?4 AND model_id = ?3 AND org_id = ?1) AS model_fee, (SELECT sum(fee) FROM job_models WHERE job_id = ?4 AND org_id = ?1) AS job_fee" : "NULL AS model_fee, NULL AS job_fee"}
      FROM (SELECT 1) LEFT JOIN jobs j ON j.id = ?4 AND j.org_id = ?1`,
  ).bind(org.id, ids.client, ids.model, ids.job).first<Source>();
  const found: Record<(typeof knownBlanks)[number], string | null | undefined | 0> = {
    agency_name: org.name,
    today: dayName(todayIn(org.timezone)),
    client_name: row?.client_name,
    model_name: row?.model_name,
    job_title: row?.job_title,
    job_starts: row?.starts_on && dayName(row.starts_on),
    // A job with one day has no last day saved.
    job_ends: row?.starts_on && dayName(row.ends_on ?? row.starts_on),
    contract_end: endsOn && dayName(endsOn),
    // A fee of nothing means it hasn't been agreed yet, so the blank stays empty.
    model_fee: row?.model_fee && moneyText(row.model_fee, org.currency),
    job_fee: row?.job_fee && moneyText(row.job_fee, org.currency),
  };
  return Object.fromEntries(Object.entries(found).flatMap(([name, value]) => (value ? [[name, cleanValue(value)]] : [])));
}

/** Fills the empty blanks we know, keeps what people typed, and drops values for blanks no longer in the text. */
export async function fillKnown(member: Member, body: string, typed: Values, ids: { client: string | null; model: string | null; job: string | null }, endsOn: string | null) {
  const found = await known(member, ids, endsOn);
  return Object.fromEntries(blanksIn(body).flatMap((name) => {
    const own = Object.hasOwn(typed, name) ? typed[name] : "";
    // The end date also drives the "ending soon" list, so the text always follows it.
    const value = name === "contract_end" && endsOn ? found[name] : own || (Object.hasOwn(found, name) ? found[name] : "");
    return value ? [[name, value]] : [];
  }));
}
