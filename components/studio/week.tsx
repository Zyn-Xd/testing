import Link from "next/link";
import { cn } from "@/lib/cn";
import { dayName } from "@/lib/format";
import { type Bar, placeWeek, type WeekJob } from "@/lib/platform/week";

type Props = { base: string; days: string[]; models: { id: string; name: string }[]; jobs: WeekJob[] };
const names = { confirmed: "Confirmed", option: "Option" } as Record<string, string>;
const look = (bar: Bar) => (bar.clash ? "border-2 border-error bg-field text-error" : bar.status === "confirmed" ? "bg-plum text-white dark:bg-rose dark:text-plum" : "border border-dashed border-soft bg-field text-ink");
const what = (bar: Bar) => `${bar.title}${bar.client ? `, ${bar.client}` : ""}. ${bar.clash ? "Clash: confirmed twice" : names[bar.status]}`;

/** Who is working, one row for each model. Solid is confirmed, dashed is an option. */
export function Week({ base, days, models, jobs }: Props) {
  const rows = models.map((model) => ({ model, bars: placeWeek(jobs.filter((job) => job.model_id === model.id), days) }));
  return (
    <>
      <div className="hidden overflow-hidden rounded-[14px] border border-line bg-field md:block">
        <div className="grid grid-cols-[180px_repeat(7,minmax(0,1fr))] bg-card text-sm font-semibold text-soft">
          <span className="px-4 py-2.5">Model</span>
          {days.map((day, i) => <span key={day} className={cn("border-l border-line px-2 py-2.5", i === 0 && "text-ink")}>{i === 0 ? "Today" : dayName(day, "en", "short").split(" ").slice(0, 2).join(" ").replace(",", "")}</span>)}
        </div>
        {rows.map(({ model, bars }) => (
          <div key={model.id} className="grid grid-cols-[180px_minmax(0,1fr)] border-t border-line">
            <Link href={`${base}/models/${model.id}`} className="self-center truncate px-4 py-3 font-semibold hover:underline">{model.name}</Link>
            <ul className="grid auto-rows-[34px] grid-cols-7 content-center gap-y-1 py-1.5 [background:repeating-linear-gradient(90deg,var(--line)_0_1px,transparent_1px_calc(100%/7))]">
              {bars.map((bar) => (
                <li key={bar.id} style={{ gridColumn: `${bar.from + 1} / span ${bar.length}`, gridRow: bar.lane + 1 }} className="px-1">
                  <Link href={`${base}/bookings/${bar.id}`} title={what(bar)} aria-label={what(bar)} className={cn("flex h-full items-center rounded-lg px-2.5 text-sm font-semibold hover:opacity-85", look(bar))}><span className="truncate">{bar.clash && "Clash: "}{bar.title}</span></Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <ul className="grid gap-2 md:hidden">
        {rows.map(({ model, bars }) => (
          <li key={model.id} className="rounded-[14px] border border-line bg-field p-4">
            <Link href={`${base}/models/${model.id}`} className="font-semibold">{model.name}</Link>
            {bars.length ? bars.map((bar) => <Link key={bar.id} href={`${base}/bookings/${bar.id}`} className={cn("mt-2 block rounded-lg px-3 py-2 text-sm font-semibold", look(bar))}>{bar.from === 0 ? "Today" : dayName(days[bar.from], "en", "short")}{bar.length > 1 && `, ${bar.length} days`}<span className="block font-normal">{what(bar)}</span></Link>) : <p className="text-soft">Nothing booked this week</p>}
          </li>
        ))}
      </ul>
    </>
  );
}
