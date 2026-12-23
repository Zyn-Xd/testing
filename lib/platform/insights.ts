import { addMonths, isoDay, monthOf } from "../format";
import { env } from "../server/env";
import { addDays, todayIn } from "./bookings/days";
import { type ClientHabit, habitOf } from "./habits";
import type { Member } from "./types";

const MOST = 1000;
const worked = "j.status IN ('confirmed', 'done') AND j.starts_on IS NOT NULL";

export type ClientLine = ClientHabit & { id: string; name: string; fees: number };
/** Every client who has booked, with how their habits have changed. Fees are what was agreed on bookings in the last year. */
export async function clientHabits({ org }: Member): Promise<ClientLine[]> {
  const today = todayIn(org.timezone);
  const { results } = await env.DB.prepare(
    `SELECT c.id, c.name, group_concat(j.starts_on) AS days, coalesce(sum(CASE WHEN j.starts_on > ?3 THEN (SELECT sum(jm.fee) FROM job_models jm WHERE jm.job_id = j.id) END), 0) AS fees
     FROM jobs j JOIN clients c ON c.id = j.client_id AND c.org_id = j.org_id WHERE j.org_id = ?1 AND ${worked} AND j.starts_on <= ?2 AND c.status = 'active' GROUP BY c.id, c.name LIMIT ${MOST}`,
  ).bind(org.id, today, addDays(today, -365)).all<{ id: string; name: string; days: string; fees: number }>();
  return results
    .flatMap(({ days, ...client }) => { const habit = habitOf(days.split(",").sort(), today); return habit ? [{ ...client, ...habit }] : []; })
    .sort((a, b) => b.fees - a.fees || b.last.localeCompare(a.last) || a.name.localeCompare(b.name));
}

export type MonthAhead = { month: string; confirmed: number; option: number; enquiry: number; confirmed_fees: number; option_fees: number; enquiry_fees: number };
/** The next six months: what is firm, what is held and what has only been asked about. */
export async function monthsAhead({ org }: Member): Promise<{ months: MonthAhead[]; undated: { count: number; fees: number } }> {
  const today = todayIn(org.timezone);
  const start = monthOf(today);
  const end = addMonths(start, 6);
  const fees = "coalesce((SELECT sum(jm.fee) FROM job_models jm WHERE jm.job_id = j.id), 0)";
  const sums = (["confirmed", "option", "enquiry"] as const).map((status) => `sum(j.status = '${status}') AS ${status}, sum(CASE j.status WHEN '${status}' THEN ${fees} ELSE 0 END) AS ${status}_fees`).join(", ");
  const [dated, undated] = await env.DB.batch<Record<string, unknown>>([
    env.DB.prepare(`SELECT substr(j.starts_on, 1, 7) AS month, ${sums} FROM jobs j WHERE j.org_id = ? AND j.status IN ('confirmed', 'option', 'enquiry') AND j.starts_on >= ? AND j.starts_on < ? GROUP BY month`).bind(org.id, today, isoDay(end.year, end.month, 1)),
    env.DB.prepare(`SELECT count(*) AS count, coalesce(sum(${fees}), 0) AS fees FROM jobs j WHERE j.org_id = ? AND j.status = 'enquiry' AND j.starts_on IS NULL`).bind(org.id),
  ]);
  const found = dated.results as MonthAhead[];
  const none = { confirmed: 0, option: 0, enquiry: 0, confirmed_fees: 0, option_fees: 0, enquiry_fees: 0 };
  return {
    months: Array.from({ length: 6 }, (_, i) => {
      const at = addMonths(start, i);
      const month = isoDay(at.year, at.month, 1).slice(0, 7);
      return found.find((line) => line.month === month) ?? { month, ...none };
    }),
    undated: undated.results[0] as { count: number; fees: number },
  };
}

export type ModelLine = { id: string; name: string; bookings: number; days: number; fees: number; last_on: string | null; next_on: string | null; put_forward: number; chosen: number; away: number };
/** How each active model has done in the last year: work, castings and days they couldn't work. */
export async function modelResults({ org }: Member): Promise<ModelLine[]> {
  const today = todayIn(org.timezone);
  const since = addDays(today, -364);
  const span = (from: string, to: string) => `CAST(julianday(min(${to}, ?2)) - julianday(max(${from}, ?3)) AS INTEGER) + 1`;
  const { results } = await env.DB.prepare(
    `WITH work AS (
       SELECT jm.model_id, jm.fee, j.starts_on, coalesce(j.ends_on, j.starts_on) AS ends_on FROM job_models jm JOIN jobs j ON j.id = jm.job_id AND j.org_id = jm.org_id WHERE jm.org_id = ?1 AND ${worked}
     ), past AS (
       SELECT model_id, count(*) AS bookings, sum(${span("starts_on", "ends_on")}) AS days, sum(fee) AS fees FROM work WHERE starts_on <= ?2 AND ends_on >= ?3 GROUP BY model_id
     ), tried AS (
       SELECT model_id, count(*) AS put_forward, sum(stage = 'chosen') AS chosen FROM casting_people WHERE org_id = ?1 AND created_at >= unixepoch(?3) * 1000 GROUP BY model_id
     ), gone AS (
       SELECT model_id, sum(${span("starts_on", "ends_on")}) AS away FROM model_dates WHERE org_id = ?1 AND kind = 'unavailable' AND starts_on <= ?2 AND ends_on >= ?3 GROUP BY model_id
     )
     SELECT m.id, m.name, coalesce(p.bookings, 0) AS bookings, coalesce(p.days, 0) AS days, coalesce(p.fees, 0) AS fees,
       (SELECT max(min(w.ends_on, ?2)) FROM work w WHERE w.model_id = m.id AND w.starts_on <= ?2) AS last_on, (SELECT min(w.starts_on) FROM work w WHERE w.model_id = m.id AND w.starts_on > ?2) AS next_on,
       coalesce(t.put_forward, 0) AS put_forward, coalesce(t.chosen, 0) AS chosen, coalesce(g.away, 0) AS away
     FROM models m LEFT JOIN past p ON p.model_id = m.id LEFT JOIN tried t ON t.model_id = m.id LEFT JOIN gone g ON g.model_id = m.id
     WHERE m.org_id = ?1 AND m.status = 'active' ORDER BY days DESC, put_forward DESC, m.name, m.id LIMIT ${MOST}`,
  ).bind(org.id, today, since).all<ModelLine>();
  return results;
}
