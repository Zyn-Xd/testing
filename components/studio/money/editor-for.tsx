import { listCore } from "@/lib/platform/core";
import { listCredit } from "@/lib/platform/money/credit-terms";
import { listRebills } from "@/lib/platform/money/expenses";
import { listRates } from "@/lib/platform/money/rates";
import { getSettings } from "@/lib/platform/money/settings";
import type { DocumentRow, DraftLine } from "@/lib/platform/money/types";
import type { Org } from "@/lib/platform/types";
import { type DraftFields, Editor } from "./editor";

/** Loads what the editor chooses from. Without a document it starts a new one, with an expense on it if one was asked for. */
export async function EditorFor({ org, kind, doc, lines = [], expense }: { org: Org; kind: "quote" | "invoice"; doc?: DocumentRow; lines?: DraftLine[]; expense?: string }) {
  const [clients, jobs, models, rebills, settings, rates, credit] = await Promise.all([listCore("clients", org.id), listCore("jobs", org.id), listCore("models", org.id), kind === "invoice" ? listRebills(org.id) : [], getSettings(org.id), listRates(org.id), listCredit(org)]);
  const used = new Set(lines.map((line) => line.model_id));
  const first = rebills.find((e) => e.id === expense);
  const start: DraftFields = doc
    ? { client_id: doc.client_id, job_id: doc.job_id, bill_name: doc.bill_name, bill_details: doc.bill_details, reference: doc.reference, due_on: doc.due_on, notes: doc.notes, terms: doc.terms }
    : { client_id: first?.client_id ?? null, job_id: first?.job_id ?? null, bill_name: first?.client_name ?? "", bill_details: "", reference: "", due_on: null, notes: "", terms: settings.terms };
  return (
    <Editor
      handle={org.handle}
      currency={doc?.currency ?? org.currency}
      kind={kind}
      id={doc?.id}
      version={doc?.version}
      start={start}
      lines={first ? [{ description: first.description, quantity: 100, unit_price: first.amount, tax_rate: settings.tax_rate, model_id: null, commission: 0, expense_id: first.id }] : lines}
      defaults={{ tax_rate: settings.tax_rate, commission: settings.commission, due_days: settings.due_days }}
      clients={clients.filter((c) => c.status === "active" || c.id === start.client_id).map((c) => ({ value: c.id, name: c.name }))}
      jobs={jobs.filter((j) => j.status !== "cancelled" || j.id === start.job_id).map((j) => ({ value: j.id, name: j.title, client: j.client_id }))}
      models={models.filter((m) => m.status !== "archived" || used.has(m.id)).map((m) => ({ value: m.id, name: m.name }))}
      rates={rates}
      credit={(doc?.currency ?? org.currency) === org.currency ? credit : []}
      expenses={rebills.map(({ id, client_id, description, amount }) => ({ id, client_id, description, amount }))}
    />
  );
}
