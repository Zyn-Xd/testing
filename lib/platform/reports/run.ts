import { monthName, monthOf } from "../../format";
import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { shortDay, todayIn } from "../bookings/days";
import { writeCsv } from "../clients/csv";
import { moneyText } from "../money";
import type { Member } from "../types";
import { type Spec, specDays, stepsBetween } from "./spec";
import { type Column, hows, type Kind, subjectOf, times } from "./subjects";

export const ROWS_SHOWN = 200;
export const ROWS_IN_FILE = 5000;
type Cell = string | number | null;
export type Ran = {
  head: { name: string; kind: Kind }[];
  rows: Cell[][];
  /** Only when it's grouped: what each line is drawn as. */
  bars: { name: string; value: number | null }[] | null;
  /** What the bars and the total are, such as "Fees, added up". */
  measure: { name: string; kind: Kind };
  count: number; total: number | null; more: boolean; from: string; to: string;
};

/**
 * Runs a report. Every piece of SQL comes from subjects.ts, found by a name readSpec has already checked against it; what people typed is only ever bound.
 * `spec` must have been read with this person's own right to see money.
 */
export async function runReport({ org }: Member, spec: Spec, most: number): Promise<Ran> {
  const subject = subjectOf(spec.subject);
  const { from, to } = specDays(spec, todayIn(org.timezone));
  const day = subject.days[spec.by].sql;
  const where = [subject.where, subject.status.sql, ...Object.values(subject.filters).map(({ sql }) => sql), ...(from ? [`${day} BETWEEN ?2 AND ?3`] : [])].join(" AND ");
  const values = [org.id, from, to, spec.status, spec.client, spec.model, spec.branch, spec.label];
  // Every value is named once here, because a statement may not be given values it doesn't use.
  const given = "WITH given AS (SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)";
  const of: Column | null = spec.of ? subject.columns[spec.of] : null;
  const sumOf = (sql: string) => (spec.how === "sum" ? `coalesce(sum(${sql}), 0)` : `avg(${sql})`);
  const measure = of ? { name: `${of.name}, ${hows[spec.how].toLowerCase()}`, kind: of.kind } : { name: `Number of ${subject.many}`, kind: "number" as const };
  const whole = env.DB.prepare(`${given} SELECT count(*) AS count, ${of ? sumOf(of.sql) : "count(*)"} AS total FROM ${subject.from} WHERE ${where}`).bind(...values);
  const done = (lines: { results: Record<string, Cell>[] }, sums: { results: Record<string, Cell>[] }) => ({ measure, from, to, count: Number(sums.results[0].count), total: sums.results[0].total as number | null, more: lines.results.length > most, found: lines.results.slice(0, most) });

  if (!spec.group) {
    const columns = spec.columns.map((name) => subject.columns[name]);
    const list = env.DB.prepare(`${given} SELECT ${columns.map(({ sql }, i) => `${sql} AS c${i}`).join(", ")} FROM ${subject.from} WHERE ${where} ORDER BY ${day} DESC, 1 LIMIT ${most + 1}`).bind(...values);
    const { found, ...rest } = done(...((await env.DB.batch<Record<string, Cell>>([list, whole])) as [{ results: Record<string, Cell>[] }, { results: Record<string, Cell>[] }]));
    return { ...rest, bars: null, head: columns.map(({ name, kind }) => ({ name, kind })), rows: found.map((row) => columns.map(({ names }, i) => { const cell = row[`c${i}`]; return names && cell !== null ? (names[cell] ?? cell) : cell; })) };
  }

  const time = Object.hasOwn(times, spec.group);
  const step = { month: `substr(${day}, 1, 7)`, quarter: `substr(${day}, 1, 4) || ' Q' || ((CAST(substr(${day}, 6, 2) AS INTEGER) + 2) / 3)`, year: `substr(${day}, 1, 4)` }[spec.group];
  const group = time ? { name: times[spec.group as keyof typeof times], key: step!, label: step!, join: "", instead: undefined } : subject.groups[spec.group];
  const each = of ? sumOf(group.instead?.[spec.of] ?? of.sql) : "count(*)";
  const lines = env.DB.prepare(
    `${given} SELECT max(${group.label}) AS label, count(*) AS count, ${each} AS value FROM ${subject.from} ${group.join ?? ""} WHERE ${where}${time ? ` AND ${day} IS NOT NULL` : ""} GROUP BY ${group.key} ORDER BY ${time ? "label" : "value DESC, count DESC, label"} LIMIT ${most + 1}`,
  ).bind(...values);
  const { found, ...rest } = done(...((await env.DB.batch<Record<string, Cell>>([lines, whole])) as [{ results: Record<string, Cell>[] }, { results: Record<string, Cell>[] }]));
  const words = spec.group === "status" ? subject.status.options : spec.group === "type" ? subject.columns.type.names! : null;
  const steps = time ? stepsBetween(from, to, spec.group) : [];
  const empty = (label: string) => ({ label, count: 0, value: spec.how === "average" ? null : 0 });
  const shown = steps.length ? steps.map((label) => found.find((row) => row.label === label) ?? empty(label)) : found;
  const nameOf = (label: Cell) => (words?.[String(label)] ?? (spec.group === "month" ? monthName(monthOf(`${label}-01`)) : String(label ?? "Not set")));
  const rows = shown.map((row) => [nameOf(row.label), Number(row.count), ...(of ? [row.value] : [])]);
  return {
    ...rest, head: [{ name: group.name, kind: "text" }, { name: `Number of ${subject.many}`, kind: "number" }, ...(of ? [measure] : [])], rows,
    bars: rows.map((row) => ({ name: String(row[0]), value: row.at(-1) as number | null })),
  };
}

const tidy = (value: number) => String(Math.round(value * 10) / 10);
export function cellText(cell: Cell, kind: Kind, currency: string) {
  if (cell === null || cell === "") return "";
  return kind === "money" ? moneyText(Math.round(Number(cell)), currency) : kind === "number" ? tidy(Number(cell)) : kind === "day" ? shortDay(String(cell)) : String(cell);
}

/** The report as a spreadsheet, with whole numbers and days a spreadsheet can sort. */
export async function reportFile(member: Member, spec: Spec) {
  const { head, rows, more } = await runReport(member, spec, ROWS_IN_FILE);
  if (more) throw new Refuse(409, `That is more than ${ROWS_IN_FILE} lines. Choose a shorter time.`);
  const cell = (value: Cell, kind: Kind) => (value === null ? "" : kind === "money" ? Math.round(Number(value)) / 100 : kind === "number" ? Number(tidy(Number(value))) : String(value));
  return writeCsv([head.map(({ name, kind }) => (kind === "money" ? `${name} (${member.org.currency})` : name)), ...rows.map((row) => row.map((value, i) => cell(value, head[i].kind)))]);
}
