import { Empty, Table } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { cellText, type Ran, ROWS_SHOWN } from "@/lib/platform/reports/run";
import type { Spec } from "@/lib/platform/reports/spec";
import { subjectOf } from "@/lib/platform/reports/subjects";

const MOST_BARS = 24;

/** What a report found: its total, bars when it's grouped, and always the table the bars are drawn from. */
export function Result({ spec, ran, currency, about }: { spec: Spec; ran: Ran; currency: string; about: string }) {
  const subject = subjectOf(spec.subject);
  const { measure, bars, head, rows, count, total } = ran;
  const top = Math.max(1, ...(bars ?? []).map(({ value }) => value ?? 0));
  const shown = bars && (spec.group === "month" || spec.group === "quarter" || spec.group === "year" ? bars.slice(-MOST_BARS) : bars.slice(0, MOST_BARS));
  const status = spec.status ? subject.status.options[spec.status] : subject.status.any;
  const label = `${subject.name}${spec.group ? ` by ${head[0].name.toLowerCase()}` : ""}`;
  return (
    <section aria-label="What the report found" className="grid gap-6">
      <div>
        <p className="max-w-[70ch] text-xl leading-snug">{`${count} ${count === 1 ? subject.one : subject.many}${spec.of ? `. ${measure.name}: ${total === null ? "nothing to go by" : cellText(total, measure.kind, currency)}` : ""}.`}</p>
        <p className="mt-1 text-soft">{`${ran.from ? `${subject.days[spec.by].name} from ${shortDay(ran.from)} to ${shortDay(ran.to)}` : "All of time"}. ${status}${about ? `, ${about}` : ""}.`}</p>
      </div>
      {count === 0 ? <Empty><p>Nothing matches. Try a longer time or fewer filters.</p></Empty> : (
        <>
          {shown && (
            <figure>
              <figcaption className="mb-3 font-semibold">{`${measure.name}${bars!.length > shown.length ? `, ${spec.group in subject.groups ? "the biggest" : "the latest"} ${MOST_BARS}` : ""}`}</figcaption>
              {/* The table below says the same, so screen readers skip the drawing. */}
              <ol aria-hidden className="grid gap-2">
                {shown.map(({ name, value }, i) => (
                  <li key={`${name} ${i}`} className="grid items-center gap-x-4 sm:grid-cols-[minmax(120px,220px)_1fr_120px]">
                    <span className="truncate font-semibold">{name}</span>
                    <span className="h-6 overflow-hidden rounded-md bg-card"><span className="block h-full bg-rose print:border print:border-ink" style={{ width: `${(Math.max(0, value ?? 0) / top) * 100}%` }} /></span>
                    <span className="tabular-nums sm:text-right">{value === null ? "None" : cellText(value, measure.kind, currency)}</span>
                  </li>
                ))}
              </ol>
            </figure>
          )}
          <Table label={label} head={head.map(({ name }) => name)}>
            {rows.map((row, i) => <tr key={i}>{row.map((cell, n) => <td key={n} className={head[n].kind === "text" ? "min-w-32 wrap-anywhere" : "whitespace-nowrap tabular-nums"}>{cellText(cell, head[n].kind, currency)}</td>)}</tr>)}
          </Table>
          {ran.more && <p className="text-soft">{`Only the first ${ROWS_SHOWN} lines are shown. The spreadsheet has more, and the totals count everything.`}</p>}
          {spec.group === "model" && <p className="text-soft">{`Something with several models counts once for each of them, so the lines can add up to more than ${count}.`}</p>}
        </>
      )}
    </section>
  );
}
