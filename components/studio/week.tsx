import type { ComponentProps, CSSProperties } from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { dayName } from "@/lib/format";
import { type Bar, placeWeek, type WeekJob } from "@/lib/platform/week";
import { Face } from "./face";

/** `src` is a cover photo, or null for initials. Leave it out to show names alone. */
type Model = { id: string; name: string; src?: string | null };
/** Without `base` it is only a picture: an example, with nothing to open. */
type Props = { base?: string; days: string[]; models: Model[]; jobs: WeekJob[] };
const Go = ({ to, base, ...rest }: Omit<ComponentProps<"a">, "href"> & { to: string; base?: string }) => (base ? <Link href={base + to} {...rest} /> : <span {...rest} />);
const names = { confirmed: "Confirmed", option: "Option" } as Record<string, string>;
const look = (bar: Bar) => (bar.clash ? "border-2 border-error bg-field text-error" : bar.status === "confirmed" ? "bg-plum text-white dark:bg-rose dark:text-plum" : "border border-dashed border-soft bg-field text-ink");
const what = (bar: Bar) => `${bar.title}${bar.client ? `, ${bar.client}` : ""}. ${bar.clash ? "Clash: confirmed twice" : names[bar.status]}`;

const Name = ({ model }: { model: Model }) => <>{model.src !== undefined && <Face name={model.name} src={model.src} />}<span className="truncate">{model.name}</span></>;

/** Who is working, one row for each model. Solid is confirmed, dashed is an option. */
export function Week({ base, days, models, jobs }: Props) {
  const rows = models.map((model) => ({ model, bars: placeWeek(jobs.filter((job) => job.model_id === model.id), days) }));
  const faces = models.some((model) => model.src !== undefined);
  return (
    <>
      <div className="hidden overflow-hidden rounded-[14px] border border-line bg-field md:block">
        <div className={cn("grid bg-card text-sm font-semibold text-soft", faces ? "grid-cols-[212px_repeat(7,minmax(0,1fr))]" : "grid-cols-[180px_repeat(7,minmax(0,1fr))]")}>
          <span className="px-4 py-2.5">Model</span>
          {days.map((day, i) => <span key={day} className={cn("border-l border-line px-2 py-2.5", i === 0 && "text-ink")}>{i === 0 ? "Today" : dayName(day, "en", "short").split(" ").slice(0, 2).join(" ").replace(",", "")}</span>)}
        </div>
        {rows.map(({ model, bars }, row) => (
          <div key={model.id} className={cn("grid border-t border-line", faces ? "grid-cols-[212px_minmax(0,1fr)]" : "grid-cols-[180px_minmax(0,1fr)]")}>
            <Go base={base} to={`/models/${model.id}`} className={cn("flex items-center gap-3 self-center px-4 font-semibold hover:underline", model.src === undefined ? "py-3" : "py-2")}><Name model={model} /></Go>
            <ul className="grid auto-rows-[34px] grid-cols-7 content-center gap-y-1 py-1.5 [background:repeating-linear-gradient(90deg,var(--line)_0_1px,transparent_1px_calc(100%/7))]">
              {bars.map((bar) => (
                <li key={bar.id} style={{ gridColumn: `${bar.from + 1} / span ${bar.length}`, gridRow: bar.lane + 1, "--row": row } as CSSProperties} className="week-bar px-1">
                  <Go base={base} to={`/bookings/${bar.id}`} title={what(bar)} aria-label={what(bar)} className={cn("flex h-full items-center rounded-lg px-2.5 text-sm font-semibold transition-opacity hover:opacity-85", look(bar))}><span className="truncate">{bar.clash && "Clash: "}{bar.title}</span></Go>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <ul className="grid gap-2 md:hidden">
        {rows.map(({ model, bars }) => (
          <li key={model.id} className="rounded-[14px] border border-line bg-field p-4">
            <Go base={base} to={`/models/${model.id}`} className="flex items-center gap-3 font-semibold"><Name model={model} /></Go>
            {bars.length ? bars.map((bar) => <Go key={bar.id} base={base} to={`/bookings/${bar.id}`} className={cn("mt-2 block rounded-lg px-3 py-2 text-sm font-semibold", look(bar))}>{bar.from === 0 ? "Today" : dayName(days[bar.from], "en", "short")}{bar.length > 1 && `, ${bar.length} days`}<span className="block font-normal">{what(bar)}</span></Go>) : <p className={cn("text-soft", model.src !== undefined && "-mt-2 pl-12")}>Nothing booked this week</p>}
          </li>
        ))}
      </ul>
    </>
  );
}
