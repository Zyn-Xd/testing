import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { day, type Input, items, object, oneOf, text, whole } from "../input";
import { logged } from "../orgs";
import { newId } from "../secrets";
import type { Member } from "../types";
import { change } from "./change";
import { getCredited, getDocument, getLines } from "./documents";
import { getSettings, sellerFrom, todayFor } from "./settings";
import { addDays, creditTax, totals } from "./sums";
import { kindNames, paymentMethods } from "./types";

/** The next number, worked out inside the change that uses it, so two at once can't share one and none is skipped. */
const nextNumber = `coalesce((SELECT max(n.number) + 1 FROM money_documents n WHERE n.org_id = money_documents.org_id AND n.kind = money_documents.kind),
  (SELECT s.first_invoice FROM money_numbers s WHERE s.org_id = money_documents.org_id AND money_documents.kind = 'invoice'), 1)`;

export async function issue(member: Member, id: string, input: Input) {
  const doc = await getDocument(member.org.id, id);
  const settings = await getSettings(member.org.id);
  const today = todayFor(member.org);
  if (doc.state === "draft" && !doc.bill_name) throw new Refuse(400, "Choose who it’s for first.");
  if (doc.state === "draft" && doc.due_on && doc.due_on < today) throw new Refuse(400, doc.kind === "quote" ? "The last day to accept has already passed." : "The due date has already passed.");
  const due = doc.due_on ?? (doc.kind === "invoice" ? addDays(today, settings.due_days) : null);
  const [done] = await change<{ number: number }>([
    env.DB.prepare(`UPDATE money_documents SET state = 'issued', number = ${nextNumber}, issued_on = ?, due_on = ?, seller = ?, version = ?, updated_at = ? WHERE id = ? AND org_id = ? RETURNING number`)
      .bind(today, due, JSON.stringify(sellerFrom(member.org, settings)), whole(input.version, "The version", 1, Number.MAX_SAFE_INTEGER - 1) + 1, Date.now(), id, member.org.id),
    logged(member, `issued ${doc.kind === "quote" ? "a quote" : "an invoice"}`, doc.bill_name, id),
  ]);
  return { number: done.results[0]?.number };
}

export async function voidIt(member: Member, id: string, input: Input) {
  const doc = await getDocument(member.org.id, id);
  await change([
    env.DB.prepare("UPDATE money_documents SET state = 'void', void_reason = ?, version = ?, updated_at = ? WHERE id = ? AND org_id = ?").bind(text(input.reason, "The reason", 300), doc.version + 1, Date.now(), id, member.org.id),
    logged(member, `voided ${doc.kind === "quote" ? "a quote" : "an invoice"}`, doc.bill_name, id),
  ]);
  return {};
}

/** For an answer that came by phone or email. Clients answer for themselves in links.ts. */
export async function recordAnswer(member: Member, id: string, input: Input) {
  const doc = await getDocument(member.org.id, id);
  const answer = oneOf(input.answer, ["accepted", "declined"] as const, "The answer");
  await change([
    env.DB.prepare("UPDATE money_documents SET state = ?, answered_by = ?, answered_at = ?, version = ?, updated_at = ? WHERE id = ? AND org_id = ?")
      .bind(answer, `${text(input.name, "Who answered", 80)} (recorded by ${member.user.name})`, Date.now(), doc.version + 1, Date.now(), id, member.org.id),
    logged(member, `marked a quote as ${answer}`, doc.bill_name, id),
  ]);
  return {};
}

/**
 * Credits amounts of an invoice's lines, before tax. The credit note and its number are made in one go.
 * Raising the invoice's version makes two credits at once take turns, so neither works out its tax from old sums.
 */
export async function credit(member: Member, id: string, input: Input) {
  const orgId = member.org.id;
  const invoice = await getDocument(orgId, id);
  if (invoice.kind !== "invoice" || invoice.state !== "issued") throw new Refuse(409, "Only an issued invoice can be credited.");
  const [lines, credited] = await Promise.all([getLines(orgId, id), getCredited(orgId, id)]);
  const seen = new Set<string>();
  const parts = items(input.lines, "lines", 100).map((value) => {
    const { line_id, amount } = object(value);
    const line = lines.find((l) => l.id === line_id);
    if (!line || seen.has(line.id)) throw new Refuse(404, "That line isn’t on this invoice.");
    seen.add(line.id);
    const before = credited.find((c) => c.line_id === line.id) ?? { net: 0, tax: 0 };
    const net = whole(amount, "The amount to credit (in pence)", 1, Number.MAX_SAFE_INTEGER);
    if (net > line.net - before.net) throw new Refuse(409, `“${line.description}” has less than that left to credit.`);
    return { id: newId(), line_id: line.id, description: line.description, tax_rate: line.tax_rate, net, tax: creditTax(line, before, net) };
  });
  if (!parts.length) throw new Refuse(400, "Enter an amount to credit.");
  const creditId = newId();
  const now = Date.now();
  const { net, tax, total } = totals(parts);
  const [, , , done] = await change<{ number: number }>([
    env.DB.prepare("UPDATE money_documents SET version = ?, updated_at = ? WHERE id = ? AND org_id = ?").bind(invoice.version + 1, now, id, orgId),
    env.DB.prepare(
      `INSERT INTO money_documents (id, org_id, kind, currency, client_id, job_id, credits_id, bill_name, bill_details, reference, seller, notes, net, tax, total, created_at, updated_at)
       VALUES (?, ?, 'credit', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(creditId, orgId, invoice.currency, invoice.client_id, invoice.job_id, id, invoice.bill_name, invoice.bill_details, invoice.reference, invoice.seller, text(input.reason, "The reason", 300), net, tax, total, now, now),
    env.DB.prepare(
      `INSERT INTO money_lines (id, org_id, document_id, position, description, quantity, unit_price, tax_rate, net, tax, credits_line_id)
       SELECT value ->> 'id', ?1, ?2, key, value ->> 'description', 100, value ->> 'net', value ->> 'tax_rate', value ->> 'net', value ->> 'tax', value ->> 'line_id' FROM json_each(?3)`,
    ).bind(orgId, creditId, JSON.stringify(parts)),
    env.DB.prepare(`UPDATE money_documents SET state = 'issued', number = ${nextNumber}, issued_on = ?, version = 2 WHERE id = ? AND org_id = ? RETURNING number`).bind(todayFor(member.org), creditId, orgId),
    logged(member, "credited an invoice", invoice.bill_name, creditId),
  ]);
  return { id: creditId, number: done.results[0]?.number };
}

export async function addPayment(member: Member, id: string, input: Input) {
  const doc = await getDocument(member.org.id, id);
  const kind = oneOf(input.kind, ["payment", "refund"] as const, "The kind of payment");
  const paidOn = day(input.paid_on, "The date");
  if (paidOn && paidOn > todayFor(member.org)) throw new Refuse(400, "The date is in the future. Record money once it has moved.");
  const paymentId = newId();
  await change([
    env.DB.prepare("INSERT INTO money_payments (id, org_id, invoice_id, kind, amount, paid_on, method, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(paymentId, member.org.id, id, kind, whole(input.amount, "The amount (in pence)", 1, 100_000_000_000), paidOn, oneOf(input.method, paymentMethods, "How it was paid"), text(input.note, "The note", 200, false), Date.now()),
    logged(member, `recorded a ${kind}`, `${kindNames[doc.kind]} for ${doc.bill_name}`, id),
  ]);
  return { id: paymentId };
}

export async function deletePayment(member: Member, id: string) {
  const found = await env.DB.prepare("SELECT kind, invoice_id FROM money_payments WHERE id = ? AND org_id = ?").bind(id, member.org.id).first<{ kind: string; invoice_id: string }>();
  if (!found) throw new Refuse(404, "That payment doesn’t exist.");
  await change([
    env.DB.prepare("DELETE FROM money_payments WHERE id = ? AND org_id = ?").bind(id, member.org.id),
    logged(member, `deleted a ${found.kind} entered by mistake`, "", found.invoice_id),
  ]);
}
