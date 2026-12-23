import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { day, type Input } from "../input";
import { logged } from "../orgs";
import type { Member } from "../types";
import { getDocument, getLines } from "./documents";
import { addDraft } from "./drafts";
import { todayFor } from "./settings";
import { mustHaveChanged, save } from "../team/save";
import { nextTurn, turnNames, turns } from "./turns";

export type Repeat = { every_months: 1 | 3 | 6 | 12; next_on: string; month_day: number };

export const getRepeat = (orgId: string, invoiceId: string) =>
  env.DB.prepare("SELECT every_months, next_on, month_day FROM money_repeats WHERE invoice_id = ? AND org_id = ?").bind(invoiceId, orgId).first<Repeat>();

/** A new draft with the same client, lines and wording. Expenses stay behind, because each can be charged only once. */
export async function copyDocument(member: Member, id: string) {
  const orgId = member.org.id;
  const doc = await getDocument(orgId, id);
  if (doc.kind === "credit") throw new Refuse(409, "A credit note can’t be copied.");
  if (doc.currency !== member.org.currency) throw new Refuse(409, `This is in ${doc.currency}, and the workspace now uses ${member.org.currency}. Start a new one instead.`);
  const [lines, merged] = await Promise.all([
    getLines(orgId, id),
    env.DB.prepare("SELECT into_id FROM client_merges WHERE from_id = ? AND org_id = ?").bind(doc.client_id ?? "", orgId).first<{ into_id: string }>(),
  ]);
  const copied = lines.filter((line) => !line.expense_id).map((line) => ({ ...line, commission: line.model_id ? line.commission : 0 }));
  if (!copied.length) throw new Refuse(409, "Everything on this is a cost charged on, and that can only be charged once.");
  return addDraft(member, doc.kind, { ...doc, client_id: merged?.into_id ?? doc.client_id, job_id: null, due_on: null, lines: copied });
}

async function needInvoice(member: Member, id: string) {
  const doc = await getDocument(member.org.id, id);
  if (doc.kind !== "invoice" || doc.state !== "issued") throw new Refuse(409, "Only an issued invoice can repeat.");
  return doc;
}

export async function setRepeat(member: Member, id: string, input: Input) {
  const doc = await needInvoice(member, id);
  const every = turns.find((months) => String(months) === String(input.every));
  if (!every) throw new Refuse(400, "How often isn’t one of the choices.");
  const next = day(input.next_on, "The next day")!;
  if (next < todayFor(member.org)) throw new Refuse(400, "The next day has already passed.");
  await env.DB.batch([
    env.DB.prepare("INSERT OR REPLACE INTO money_repeats (invoice_id, org_id, every_months, next_on, month_day, created_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id, member.org.id, every, next, Number(next.slice(8)), Date.now()),
    logged(member, `set an invoice to repeat ${turnNames[every].toLowerCase()}`, doc.bill_name, id),
  ]);
  return {};
}

export async function stopRepeat(member: Member, id: string) {
  const doc = await getDocument(member.org.id, id);
  await save([
    env.DB.prepare("DELETE FROM money_repeats WHERE invoice_id = ? AND org_id = ?").bind(id, member.org.id),
    mustHaveChanged(),
    logged(member, "stopped an invoice repeating", doc.bill_name, id),
  ], "This invoice doesn’t repeat.");
}

/** Makes the copy that is due and moves the day on. The day is moved first, so two people pressing at once can't both make one. */
export async function takeTurn(member: Member, id: string) {
  await needInvoice(member, id);
  const repeat = await getRepeat(member.org.id, id);
  if (!repeat) throw new Refuse(409, "This invoice doesn’t repeat.");
  if (repeat.next_on > todayFor(member.org)) throw new Refuse(409, "The next one isn’t due yet.");
  const move = (from: string, to: string) => env.DB.prepare("UPDATE money_repeats SET next_on = ? WHERE invoice_id = ? AND org_id = ? AND next_on = ?").bind(to, id, member.org.id, from);
  const later = nextTurn(repeat.next_on, repeat.every_months, repeat.month_day);
  await save([move(repeat.next_on, later), mustHaveChanged()], "Somebody has just made this one.");
  try {
    return { id: await copyDocument(member, id) };
  } catch (error) {
    await move(later, repeat.next_on).run(); // No copy was made, so it's still due.
    throw error;
  }
}
