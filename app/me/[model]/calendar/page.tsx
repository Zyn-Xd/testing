import type { Metadata } from "next";
import Link from "next/link";
import { EntryLine, entryTones } from "@/components/me/entries";
import { LinkMaker } from "@/components/studio/link-maker";
import { OwnDates } from "@/components/studio/models/own-dates";
import { Badge, ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { addMonths, isoDay, type Month, monthDays, monthName, monthOf } from "@/lib/format";
import { addDays } from "@/lib/platform/bookings/days";
import { entriesOn } from "@/lib/platform/me/agenda";
import { diaryBetween, diaryLinks } from "@/lib/platform/me/diary";
import { pageModel } from "@/lib/platform/me/visit";
import { loadOwnWork } from "@/lib/platform/models/own-page";

export const metadata: Metadata = { title: "Calendar" };
const week = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const key = ({ year, month }: Month) => isoDay(year, month, 1).slice(0, 7);

export default async function Page({ params, searchParams }: { params: Promise<{ model: string }>; searchParams: Promise<{ month?: string | string[] }> }) {
  const visit = await pageModel((await params).model);
  const { today } = visit;
  const asked = (await searchParams).month;
  const month = monthOf(typeof asked === "string" && /^20\d\d-(0[1-9]|1[0-2])$/.test(asked) ? `${asked}-01` : today);
  const { lead, days } = monthDays(month);
  const [entries, links, work] = await Promise.all([diaryBetween(visit, days[0], days[days.length - 1]), diaryLinks(visit), loadOwnWork(visit)]);
  const base = `/me/${visit.model_id}`;
  const to = (by: number) => `${base}/calendar?month=${key(addMonths(month, by))}`;
  return (
    <>
      <PageHead title={monthName(month)}>
        <ButtonLink href={to(-1)} look="quiet" small>Earlier</ButtonLink>
        <ButtonLink href={`${base}/calendar`} look="quiet" small>This month</ButtonLink>
        <ButtonLink href={to(1)} look="quiet" small>Later</ButtonLink>
      </PageHead>
      <div className="grid gap-5">
        <div className="hidden grid-cols-7 overflow-hidden rounded-[14px] border border-line bg-line gap-px sm:grid" aria-hidden>
          {week.map((name) => <span key={name} className="bg-card px-2 py-1.5 text-sm font-semibold text-soft">{name}</span>)}
          {Array.from({ length: lead }, (_, i) => <span key={i} className="bg-page" />)}
          {days.map((day) => (
            <div key={day} className="min-h-24 bg-field p-1.5">
              <span className={day === today ? "inline-grid size-7 place-items-center rounded-full bg-ink font-semibold text-page" : "inline-grid size-7 place-items-center text-soft"}>{Number(day.slice(8))}</span>
              {entriesOn(entries, day).map((entry) => <Link key={entry.at} tabIndex={-1} href={entry.to >= today ? `${base}/work#${entry.at}` : `${base}/work/past`} className="mt-1 block truncate text-sm [&>span]:max-w-full [&>span]:truncate" title={entry.title}><Badge tone={entryTones[entry.kind]}>{entry.time && `${entry.time} `}{entry.title}</Badge></Link>)}
            </div>
          ))}
          {Array.from({ length: (7 - ((lead + days.length) % 7)) % 7 }, (_, i) => <span key={i} className="bg-page" />)}
        </div>
        <Card title="In this month">
          {entries.length ? <ul className="grid gap-4">{entries.map((entry) => <EntryLine key={entry.at} entry={entry} base={base} today={today} />)}</ul> : <p className="text-soft">Nothing in {monthName(month)}.</p>}
        </Card>
        <Card title="Dates you can’t work"><OwnDates path={`studio${base}`} dates={work.dates} today={today} /></Card>
        <Card title="In your phone’s calendar">
          <LinkMaker path={`me/${visit.model_id}/calendar`} links={links} today={today} suggested={addDays(today, 180)} warning="Any phone that follows it stops getting changes.">
            <p>Make a link and add it to your phone’s calendar as a subscription. New jobs, castings and changes then show up there by themselves, usually within a few hours. Anyone with the link can see your diary, so keep it to yourself.</p>
          </LinkMaker>
        </Card>
      </div>
    </>
  );
}
