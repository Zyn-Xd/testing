import type { JobStatus } from "./types";

export type WeekJob = { id: string; title: string; client: string | null; status: JobStatus; starts_on: string; ends_on: string | null; model_id: string };
export type Bar = WeekJob & { from: number; length: number; lane: number; clash: boolean };

export const daysFrom = (first: string, count: number) => Array.from({ length: count }, (_, i) => new Date(Date.parse(first) + i * 86_400_000).toISOString().slice(0, 10));

/** Places one model's jobs on a row of days. Jobs that share a day go in separate lanes, and two confirmed ones are a clash. */
export function placeWeek(jobs: WeekJob[], days: string[]): Bar[] {
  const bars: Bar[] = [];
  const lanes: number[] = [];
  const inOrder = [...jobs].sort((a, b) => a.starts_on.localeCompare(b.starts_on) || a.title.localeCompare(b.title));
  for (const job of inOrder) {
    const end = job.ends_on ?? job.starts_on;
    const covered = days.map((day, i) => (day >= job.starts_on && day <= end ? i : -1)).filter((i) => i >= 0);
    if (!covered.length) continue;
    const from = covered[0];
    const free = lanes.findIndex((until) => until <= from);
    const lane = free < 0 ? lanes.length : free;
    lanes[lane] = from + covered.length;
    bars.push({ ...job, from, length: covered.length, lane, clash: false });
  }
  const meets = (a: Bar, b: Bar) => a.from < b.from + b.length && b.from < a.from + a.length;
  return bars.map((bar) => ({ ...bar, clash: bar.status === "confirmed" && bars.some((other) => other.id !== bar.id && other.status === "confirmed" && meets(bar, other)) }));
}
