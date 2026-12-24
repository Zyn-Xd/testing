import { Refuse } from "../../server/http.ts";
import { type Filter, type How, hows, type Period, periods, type Subject, type SubjectKey, subjectKeys, subjects, times } from "./subjects.ts";

/* What someone chose for a report. It only ever holds names from subjects.ts, days, and ids or labels that are bound as values. */
export type Spec = {
  subject: SubjectKey; columns: string[]; period: Period; by: string; from: string; to: string; status: string;
  client: string; model: string; branch: string; label: string;
  group: string; how: How; of: string;
};
export const MOST_YEARS = 5;
const DAY = 86_400_000;
/** A day that exists. Written here because this file is also run by itself in tests, and format.ts can’t be. */
const isDay = (value: string) => /^\d{4}-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
const filterKeys: Filter[] = ["client", "model", "branch", "label"];

/** The columns someone may see. Without `money`, amounts don't exist here, so nothing after this can show, add up or sort by them. */
export const columnsFor = (subject: Subject, money: boolean) => Object.entries(subject.columns).filter(([, column]) => money || column.kind !== "money");
export const subjectsFor = (money: boolean) => subjectKeys.filter((key) => money || !(subjects[key] as Subject).money);
/** Columns that can be added up. */
export const sumsFor = (subject: Subject, money: boolean) => columnsFor(subject, money).filter(([, { kind }]) => kind === "number" || kind === "money");

const has = (list: object, key: string) => Object.hasOwn(list, key);

/**
 * Reads a report from an address or a saved one. What isn't in the lists is dropped, so an old address still opens.
 * Null when the subject isn't one this person can have. `partly` says that something was taken out because it's an amount.
 */
export function readSpec(params: URLSearchParams, money: boolean): { spec: Spec; partly: boolean } | null {
  const one = (name: string, most = 100) => (params.get(name) ?? "").trim().slice(0, most);
  const key = (one("subject") || "bookings") as SubjectKey;
  if (!subjectsFor(money).includes(key)) return null;
  const subject: Subject = subjects[key];
  const allowed = columnsFor(subject, money);
  const asked = params.getAll("column").slice(0, 40).filter((name) => has(subject.columns, name));
  const chosen = allowed.map(([name]) => name).filter((name) => asked.includes(name));
  const of = one("of");
  const sums = sumsFor(subject, money).map(([name]) => name);
  const how = (Object.keys(hows) as How[]).find((name) => name === one("how")) ?? "count";
  const counted = how === "count" || !sums.includes(of);
  const group = one("group");
  const period = one("period");
  const usual = subject.anytime ? "any" : "year";
  const known = has(periods, period) ? (period as Period) : usual;
  const [from, to] = [one("from"), one("to")];
  const given = (name: Filter) => (subject.filters[name] ? one(name) : "");
  return {
    spec: {
      subject: key,
      columns: chosen.length ? chosen : allowed.filter(([, column]) => column.first).map(([name]) => name),
      period: known, by: has(subject.days, one("by")) ? one("by") : Object.keys(subject.days)[0],
      from: known === "dates" && isDay(from) ? from : "", to: known === "dates" && isDay(to) ? to : "",
      status: has(subject.status.options, one("status")) ? one("status") : "",
      client: given("client"), model: given("model"), branch: given("branch"), label: given("label"),
      group: has(subject.groups, group) || has(times, group) ? group : "",
      how: counted ? "count" : how, of: counted ? "" : of,
    },
    partly: !money && (asked.length > chosen.length || (how !== "count" && has(subject.columns, of) && subject.columns[of].kind === "money")),
  };
}

/** The same report as an address, always in one order. */
export function specQuery(spec: Spec, without: readonly (keyof Spec)[] = []) {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(spec) as [keyof Spec, string | string[]][]) {
    if (without.includes(name)) continue;
    if (Array.isArray(value)) for (const column of value) params.append("column", column);
    else if (value) params.set(name, value);
  }
  return params.toString();
}

/** The first and last day a report covers, or two empty ones for all of time. */
export function specDays(spec: Pick<Spec, "period" | "from" | "to">, today: string): { from: string; to: string } {
  const [year, month] = [Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1];
  /** From the first of one month to the last day before another. Months may run past either end of the year. */
  const months = (first: number, after: number) => ({ from: new Date(Date.UTC(year, first, 1)).toISOString().slice(0, 10), to: new Date(Date.UTC(year, after, 0)).toISOString().slice(0, 10) });
  const quarter = Math.floor(month / 3) * 3;
  switch (spec.period) {
    case "any": return { from: "", to: "" };
    case "month": return months(month, month + 1);
    case "last-month": return months(month - 1, month);
    case "quarter": return months(quarter, quarter + 3);
    case "last-quarter": return months(quarter - 3, quarter);
    case "last-year": return months(-12, 0);
    case "12-months": return { from: new Date(Date.UTC(year - 1, month, Number(today.slice(8)) + 1)).toISOString().slice(0, 10), to: today };
    case "dates": {
      if (!spec.from || !spec.to) throw new Refuse(400, "Choose the first and last day.");
      if (spec.to < spec.from) throw new Refuse(400, "The last day is before the first.");
      if ((Date.parse(spec.to) - Date.parse(spec.from)) / DAY > MOST_YEARS * 366) throw new Refuse(400, `A report can cover up to ${MOST_YEARS} years.`);
      return { from: spec.from, to: spec.to };
    }
    default: return months(0, 12);
  }
}

/** Every month, quarter or year from one day to another, so a gap shows as nothing instead of being left out. */
export function stepsBetween(from: string, to: string, group: string) {
  const steps: string[] = [];
  if (!from || !to) return steps;
  const by = group === "month" ? 1 : group === "quarter" ? 3 : 12;
  let at = Number(from.slice(0, 4)) * 12 + Number(from.slice(5, 7)) - 1;
  at -= at % by;
  const end = Number(to.slice(0, 4)) * 12 + Number(to.slice(5, 7)) - 1;
  for (; at <= end; at += by) steps.push(stepKey(Math.floor(at / 12), at % 12, group));
  return steps;
}
const stepKey = (year: number, month: number, group: string) => (group === "month" ? `${year}-${String(month + 1).padStart(2, "0")}` : group === "quarter" ? `${year} Q${month / 3 + 1}` : String(year));

export const usedFilters = (spec: Spec) => filterKeys.filter((name) => spec[name]);
