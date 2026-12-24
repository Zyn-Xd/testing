import { env } from "../../server/env";
import { Refuse } from "../../server/http";
import { todayIn } from "../bookings/days";
import { type Input, oneOf, text } from "../input";
import { readMoney } from "../money";
import { logged } from "../orgs";
import { can } from "../permissions";
import { newId } from "../secrets";
import { mustHaveChanged, save } from "../team/save";
import { dayEnd, dayStart } from "../team/time";
import type { Member } from "../types";
import { type Daily, type GoalKind, goalKindKeys, goalKinds, type Pace, paceOf } from "./pace";

export type Goal = { id: string; kind: GoalKind; period: string; target: number } & Pace;

/** The years goals can be set for: last year, this one and the next. */
export const goalYears = (member: Member) => { const now = Number(todayIn(member.org.timezone).slice(0, 4)); return [now + 1, now, now - 1]; };
const kindsFor = (member: Member) => goalKindKeys.filter((kind) => can(member.role, "money") || !goalKinds[kind].money);

/** A year's goals with how each is going. Goals about amounts aren't even read for people who don't see money. */
export async function yearGoals(member: Member, year: number): Promise<Goal[]> {
  const { org } = member;
  const kinds = kindsFor(member);
  const { results } = await env.DB.prepare("SELECT id, kind, period, target FROM goals WHERE org_id = ? AND period BETWEEN ? AND ? AND kind IN (SELECT value FROM json_each(?)) ORDER BY period")
    .bind(org.id, String(year), `${year}-12`, JSON.stringify(kinds)).all<{ id: string; kind: GoalKind; period: string; target: number }>();
  const used = kinds.filter((kind) => results.some((goal) => goal.kind === kind));
  if (!used.length) return [];
  // Two years, a day at a time: every goal of the year and its comparison come out of these.
  const [from, to] = [`${year - 1}-01-01`, `${year}-12-31`];
  const sql: Record<GoalKind, string> = {
    commission: "SELECT issued_on AS day, sum(fee) AS value FROM money_earnings WHERE org_id = ?1 AND issued_on BETWEEN ?2 AND ?3 GROUP BY 1",
    invoiced: "SELECT issued_on AS day, sum(CASE kind WHEN 'credit' THEN -net ELSE net END) AS value FROM money_documents WHERE org_id = ?1 AND kind IN ('invoice', 'credit') AND state = 'issued' AND issued_on BETWEEN ?2 AND ?3 GROUP BY 1",
    bookings: "SELECT starts_on AS day, count(*) AS value FROM jobs WHERE org_id = ?1 AND status IN ('confirmed', 'done') AND starts_on BETWEEN ?2 AND ?3 GROUP BY 1",
    faces: "SELECT created_at AS at, count(*) AS value FROM models WHERE org_id = ?1 AND created_at >= ?2 AND created_at < ?3 GROUP BY 1",
  };
  const answers = await env.DB.batch<{ day?: string; at?: number; value: number }>(used.map((kind) => env.DB.prepare(sql[kind]).bind(org.id, ...(kind === "faces" ? [dayStart(from, org.timezone), dayEnd(to, org.timezone)] : [from, to]))));
  const clock = new Intl.DateTimeFormat("en-CA", { timeZone: org.timezone, year: "numeric", month: "2-digit", day: "2-digit" });
  const daily = new Map<GoalKind, Daily>(used.map((kind, i) => {
    const days: Daily = new Map();
    for (const { day, at, value } of answers[i].results) { const key = day ?? clock.format(at); days.set(key, (days.get(key) ?? 0) + value); }
    return [kind, days];
  }));
  const today = todayIn(org.timezone);
  return results
    .map((goal) => ({ ...goal, ...paceOf(daily.get(goal.kind)!, goal.period, goal.target, today) }))
    .sort((a, b) => a.period.localeCompare(b.period) || goalKindKeys.indexOf(a.kind) - goalKindKeys.indexOf(b.kind));
}

/** Sets a goal, or changes the one already there for the same thing and time. */
export async function setGoal(member: Member, input: Input) {
  const kind = oneOf(input.kind, kindsFor(member), "What to count");
  const year = oneOf(String(input.year), goalYears(member).map(String), "The year");
  const month = oneOf(input.month ?? "", ["", ...Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"))], "The month");
  const given = text(input.target, "The goal", 20);
  const target = goalKinds[kind].money ? readMoney(given) : /^\d{1,6}$/.test(given) ? Number(given) : null;
  if (!target || target > 100_000_000_000) throw new Refuse(400, goalKinds[kind].money ? "The goal should be an amount, such as 50000." : "The goal should be a whole number, such as 40.");
  const period = month ? `${year}-${month}` : year;
  await env.DB.batch([
    env.DB.prepare("INSERT INTO goals (id, org_id, kind, period, target, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (org_id, period, kind) DO UPDATE SET target = excluded.target").bind(newId(), member.org.id, kind, period, target, Date.now()),
    logged(member, "set a goal", `${goalKinds[kind].name}, ${period}`),
  ]);
}
export async function removeGoal(member: Member, id: string) {
  const goal = await env.DB.prepare("SELECT kind, period FROM goals WHERE id = ? AND org_id = ?").bind(id, member.org.id).first<{ kind: GoalKind; period: string }>();
  if (!goal) throw new Refuse(404, "That goal doesn’t exist.");
  await save([env.DB.prepare("DELETE FROM goals WHERE id = ? AND org_id = ?").bind(id, member.org.id), mustHaveChanged(), logged(member, "deleted a goal", `${goalKinds[goal.kind].name}, ${goal.period}`)]);
}
