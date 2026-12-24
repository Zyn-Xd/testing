import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { writeCsv } from "../clients/csv";
import { getCore } from "../core";
import { day, type Input, text, whole } from "../input";
import { addDraft } from "../money/drafts";
import { getSettings } from "../money/settings";
import { can } from "../permissions";
import { newId } from "../secrets";
import type { Member } from "../types";
import { datesText, daysBetween, shortDay } from "./days";
import { type HourLine, type HourRules, hourSums, lengthText, overtime, worked } from "./hours";
import { readTimeText } from "./input";
import { saveChange } from "./save";

const usual: HourRules = { day_minutes: 480, rate: 10_000 };
type Person = { model_id: string; name: string; fee: number };

/** Everyone's hours on a booking. Fees and overtime pay are left out for people who may not see money. */
export async function loadHours(member: Member, jobId: string) {
  const orgId = member.org.id;
  const job = await getCore("jobs", orgId, jobId);
  const [people, lines, rules] = await Promise.all([
    env.DB.prepare("SELECT jm.model_id, m.name, jm.fee FROM job_models jm JOIN models m ON m.id = jm.model_id WHERE jm.org_id = ? AND jm.job_id = ? ORDER BY m.name, m.id").bind(orgId, job.id).all<Person>(),
    env.DB.prepare("SELECT id, model_id, day, starts, ends, break_minutes, note FROM job_hours WHERE org_id = ? AND job_id = ? ORDER BY day").bind(orgId, job.id).all<HourLine>(),
    env.DB.prepare("SELECT r.day_minutes, r.rate, d.id AS invoice FROM job_hour_rules r LEFT JOIN money_documents d ON d.id = r.invoice_id AND d.state <> 'void' WHERE r.org_id = ? AND r.job_id = ?").bind(orgId, job.id).first<HourRules & { invoice: string | null }>(),
  ]);
  const { invoice, ...set } = rules ?? { ...usual, invoice: null };
  const days = job.starts_on ? daysBetween(job.starts_on, job.ends_on ?? job.starts_on) + 1 : 1;
  const money = can(member.role, "money");
  return {
    job, days, rules: set, invoice: money ? invoice : null,
    people: people.results.map(({ fee, ...person }) => {
      const own = lines.results.filter((line) => line.model_id === person.model_id);
      const { pay, ...sums } = hourSums(own, set, fee, days);
      return { ...person, lines: own, ...sums, ...(money && { pay }) };
    }),
  };
}

/** Adds a day, or replaces what was there for that model and day. */
export async function saveHours(member: Member, jobId: string, input: Input) {
  const orgId = member.org.id;
  const job = await getCore("jobs", orgId, jobId);
  const person = await env.DB.prepare("SELECT m.id, m.name FROM job_models jm JOIN models m ON m.id = jm.model_id WHERE jm.job_id = ? AND jm.org_id = ? AND jm.model_id = ?").bind(job.id, orgId, text(input.model, "The model", 100)).first<{ id: string; name: string }>();
  if (!person) throw new Refuse(404, "That model isn’t on this booking.");
  const on = day(input.day, "The day") as string;
  if (!job.starts_on || on < job.starts_on || on > (job.ends_on ?? job.starts_on)) throw new Refuse(400, `That day isn’t part of the booking, which is ${datesText(job.starts_on, job.ends_on)}.`);
  const [starts, ends] = [readTimeText(input.starts, "The start"), readTimeText(input.ends, "The end")];
  if (!starts || !ends) throw new Refuse(400, "Add when they started and finished.");
  const break_minutes = whole(input.break_minutes, "The break, in minutes,", 0, 600);
  if (worked({ starts, ends, break_minutes }) <= 0) throw new Refuse(400, "The break is as long as the day.");
  const id = newId();
  await saveChange({
    member, job, action: "Noted hours", detail: `${person.name}, ${shortDay(on)}, ${starts} to ${ends}`,
    statements: [env.DB.prepare(
      `INSERT INTO job_hours (id, org_id, job_id, model_id, day, starts, ends, break_minutes, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (job_id, model_id, day) DO UPDATE SET starts = excluded.starts, ends = excluded.ends, break_minutes = excluded.break_minutes, note = excluded.note`,
    ).bind(id, orgId, job.id, person.id, on, starts, ends, break_minutes, text(input.note, "The note", 300, false))],
  });
}
export async function removeHours(member: Member, jobId: string, id: string) {
  const job = await getCore("jobs", member.org.id, jobId);
  const found = await env.DB.prepare("SELECT h.day, m.name FROM job_hours h JOIN models m ON m.id = h.model_id WHERE h.id = ? AND h.job_id = ? AND h.org_id = ?").bind(id, job.id, member.org.id).first<{ day: string; name: string }>();
  if (!found) throw new Refuse(404, "Those hours are already gone.");
  await saveChange({ member, job, action: "Took off hours", detail: `${found.name}, ${shortDay(found.day)}`, statements: [env.DB.prepare("DELETE FROM job_hours WHERE id = ? AND org_id = ?").bind(id, member.org.id)] });
}
export async function saveHourRules(member: Member, jobId: string, input: Input) {
  const job = await getCore("jobs", member.org.id, jobId);
  const day_minutes = whole(input.day_minutes, "A full day, in minutes,", 30, 1440);
  const rate = whole(input.rate, "The overtime rate (in hundredths of a percent)", 0, 50_000);
  await saveChange({
    member, job, action: "Set what counts as overtime", detail: `After ${lengthText(day_minutes)}, at ${rate / 100}%`,
    statements: [env.DB.prepare("INSERT INTO job_hour_rules (job_id, org_id, day_minutes, rate) VALUES (?, ?, ?, ?) ON CONFLICT (job_id) DO UPDATE SET day_minutes = excluded.day_minutes, rate = excluded.rate").bind(job.id, member.org.id, day_minutes, rate)],
  });
}

/** A draft invoice for the overtime, one line for each model. A booking can have one at a time. */
export async function invoiceOvertime(member: Member, jobId: string) {
  const orgId = member.org.id;
  const { job, people, rules } = await loadHours(member, jobId);
  if (!job.client_id) throw new Refuse(409, "Choose a client on the booking first.");
  const owed = people.filter((person) => (person.pay ?? 0) > 0);
  if (!owed.length) throw new Refuse(409, "There’s no overtime to charge for. Check that the models have fees.");
  const [client, settings] = await Promise.all([getCore("clients", orgId, job.client_id), getSettings(orgId)]);
  return addDraft(
    member, "invoice",
    {
      client_id: client.id, job_id: job.id, bill_name: client.name, bill_details: "", reference: "", due_on: null, notes: "", terms: settings.terms,
      lines: owed.map((person) => ({ description: `${person.name}, overtime on ${job.title}, ${lengthText(person.over)}`.slice(0, 300), quantity: 100, unit_price: person.pay!, tax_rate: settings.tax_rate, model_id: person.model_id, commission: settings.commission, expense_id: null })),
    },
    {},
    (id) => [
      env.DB.prepare("INSERT OR IGNORE INTO job_hour_rules (job_id, org_id, day_minutes, rate) VALUES (?, ?, ?, ?)").bind(job.id, orgId, rules.day_minutes, rules.rate),
      env.DB.prepare("UPDATE job_hour_rules SET invoice_id = ?1, claims = CASE WHEN EXISTS (SELECT 1 FROM money_documents d WHERE d.id = job_hour_rules.invoice_id AND d.state <> 'void') THEN NULL ELSE claims + 1 END WHERE job_id = ?2 AND org_id = ?3").bind(id, job.id, orgId),
    ],
  );
}

export async function hoursCsv(member: Member, jobId: string) {
  const { people, rules } = await loadHours(member, jobId);
  return writeCsv([
    ["Model", "Day", "Started", "Finished", "Break (minutes)", "Hours worked", "Overtime hours", "Note"],
    ...people.flatMap((person) => person.lines.map((line) => [person.name, line.day, line.starts, line.ends, line.break_minutes, Number((worked(line) / 60).toFixed(2)), Number((overtime(line, rules) / 60).toFixed(2)), line.note])),
  ]);
}
