import Link from "next/link";
import { StatusBadge } from "@/components/studio/bookings/status-badge";
import { PrintStyle } from "@/components/studio/money/print";
import { Pick } from "@/components/studio/pick";
import { PrintButton } from "@/components/studio/print-button";
import { Badge, Button, ButtonLink, Empty, Input, PageHead, tab } from "@/components/studio/ui";
import { dayName } from "@/lib/format";
import { addDays, datesText, daysBetween } from "@/lib/platform/bookings/days";
import { travelNames, travelPlaces, travelTimes } from "@/lib/platform/bookings/travel-words";
import { listCore } from "@/lib/platform/core";
import { pageMember } from "@/lib/platform/session";
import { byDay, type Entry, MOST_DAYS } from "@/lib/platform/shoots/journeys";
import { loadTravel, readTravelAsk, whoFor } from "@/lib/platform/shoots/travel-list";
import type { JobStatus } from "@/lib/platform/types";

export const metadata = { title: "Travel" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const link = "font-semibold wrap-anywhere underline underline-offset-4";

/** What to show beside a line, by whether it starts, ends or was already going. */
function when({ line, at, moment }: Entry) {
  if (moment === "since") return "Already there";
  if (moment === "end") return `${line.kind === "stay" ? "Leaves" : "Gets in"}${at && ` ${at}`}`;
  return at || (line.kind === "stay" ? "Arrives" : "No time");
}

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org);
  const { org } = member;
  const asked = readTravelAsk(member, await searchParams);
  const { from, to, model } = asked;
  const [{ lines, more, people, warnings }, models] = await Promise.all([loadTravel(member, asked), listCore("models", org.id)]);
  const days = byDay(lines, from, to);
  const base = `/studio/${org.handle}/bookings`;
  const length = daysBetween(from, to) + 1;
  const query = (by = 0) => new URLSearchParams({ from: addDays(from, by), to: addDays(to, by), ...(model && { model }) });
  const name = models.find(({ id }) => id === model)?.name;
  return (
    <>
      <PageHead title="Travel" note="Every journey and stay on your bookings, day by day">
        <ButtonLink look="quiet" href={base}>All bookings</ButtonLink>
        {lines.length > 0 && <ButtonLink look="quiet" href={`/api/studio/${org.handle}/bookings/travel/export?${query()}`} download>Spreadsheet</ButtonLink>}
        {lines.length > 0 && <PrintButton quiet />}
      </PageHead>
      <PrintStyle />
      <form className="mb-5 flex flex-wrap items-end gap-3">
        <Input key={`from-${from}`} label="From" name="from" type="date" required defaultValue={from} />
        <Input key={`to-${to}`} label="To" name="to" type="date" required defaultValue={to} />
        <Pick key={model} label="Model" name="model" defaultValue={model} empty="Everyone" options={models} />
        <Button type="submit" small look="quiet">Show</Button>
      </form>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <p className="mr-auto text-soft">{`Up to ${MOST_DAYS} days at a time.`}</p>
        <Link href={`${base}/travel?${query(-length)}`} className={tab}>Earlier</Link>
        <Link href={`${base}/travel?${query(length)}`} className={tab}>Later</Link>
      </div>
      {warnings.length > 0 && (
        <section className="mb-6 rounded-[10px] border border-error p-4" aria-labelledby="look">
          <h2 id="look" className="text-xl">Worth checking</h2>
          <ul className="mt-2 grid gap-2">{warnings.map((one, i) => <li key={i} className="wrap-anywhere">{one.text} <Link href={`${base}/${one.job_id}`} aria-label={`Open the booking: ${one.text}`} className={link}>Open the booking</Link></li>)}</ul>
          <p className="mt-3 text-sm text-soft">Worked out from the days, times and places written on your bookings. Times are read as local to each place, and lines without a time aren’t compared.</p>
        </section>
      )}
      {more && <p className="mb-4 font-semibold">Only the first 1,000 lines show here. Choose fewer days.</p>}
      {days.length ? (
        <article id="paper" className="grid gap-6">
          <h2 className="text-3xl">{`${datesText(from, to)}${name ? `, ${name}` : ""}`}</h2>
          {days.map(({ day, entries }) => (
            <section key={day} data-keep>
              <h3 className="mb-2 text-xl">{dayName(day)}</h3>
              <ul className="rounded-[14px] border border-line bg-field px-5">
                {entries.map((entry) => {
                  const { line, moment } = entry;
                  return (
                    <li key={line.id + moment} className="grid gap-x-5 border-t border-line py-3 first:border-0 sm:grid-cols-[130px_1fr]">
                      <b className="font-semibold tabular-nums">{when(entry)}</b>
                      <div className="min-w-0 wrap-anywhere">
                        <p><b className="font-semibold">{`${travelNames[line.kind]}: ${line.what}`}</b>{travelPlaces(line) && `, ${travelPlaces(line)}`}</p>
                        <p>{whoFor(line, people)}</p>
                        <p className="flex flex-wrap items-center gap-x-3 text-soft"><span>{travelTimes(line)}</span><Link href={`${base}/${line.job_id}`} className="underline underline-offset-4">{line.job}</Link>{line.status !== "confirmed" && line.status !== "done" && <StatusBadge status={line.status as JobStatus} />}{line.reference && <Badge>{`Reference ${line.reference}`}</Badge>}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </article>
      ) : <Empty><p>{name ? `No journeys or stays for ${name} on these days.` : "No journeys or stays on these days."} Add them on a booking, under Travel and hotels.</p></Empty>}
    </>
  );
}
