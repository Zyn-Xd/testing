import Link from "next/link";
import { LinkMaker } from "@/components/studio/link-maker";
import { Pick } from "@/components/studio/bookings/pick";
import { Faces } from "@/components/studio/face";
import { Views } from "@/components/studio/bookings/views";
import { Button, ButtonLink, PageHead, tab } from "@/components/studio/ui";
import { cn } from "@/lib/cn";
import { addMonths, dayName, isDay, isoDay, monthDays, monthName, monthOf } from "@/lib/format";
import { addDays, datesText, todayIn, weekOf } from "@/lib/platform/bookings/days";
import { calendarLinks } from "@/lib/platform/bookings/feed";
import { bookingsBetween, MOST_IN_CALENDAR } from "@/lib/platform/bookings/queries";
import { statusNames } from "@/lib/platform/bookings/status";
import type { BookingLine } from "@/lib/platform/bookings/types";
import { listCore } from "@/lib/platform/core";
import { peopleOn, type Shown } from "@/lib/platform/models/faces";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Bookings calendar" };

type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const colours = { enquiry: "border-line", option: "border-[light-dark(#b97900,#ffdc9a)]", confirmed: "border-[light-dark(#1d7a3e,#b7ebc6)]", done: "border-line text-soft", cancelled: "border-line" };
const PER_DAY = 4;

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org);
  const asked = await searchParams;
  const today = todayIn(member.org.timezone);
  const day = isDay(asked.day) && asked.day > "1970-02" && asked.day < "9990" ? asked.day : today;
  const week = asked.view === "week";
  const month = monthOf(day);
  const inMonth = monthDays(month);
  const days = week ? weekOf(day) : inMonth.days;
  const models = await listCore("models", member.org.id);
  const model = models.find((m) => m.id === asked.model)?.id ?? "";
  const bookings = await bookingsBetween(member, days[0], days[days.length - 1], model);
  // The month view has no room for faces.
  const people = week ? await peopleOn(member.org, bookings.map((b) => b.id)) : {};

  const links = await calendarLinks(member);
  const base = `/studio/${member.org.handle}/bookings`;
  const canWrite = can(member.role, "write");
  const link = (to: string, view = week ? "week" : "month") => `${base}/calendar?${new URLSearchParams({ view, day: to, ...(model && { model }) })}`;
  const step = (by: number) => {
    const next = addMonths(month, by);
    return link(week ? addDays(day, by * 7) : isoDay(next.year, next.month, 1));
  };
  return (
    <>
      <PageHead title="Bookings">{canWrite && <ButtonLink look="red" href={`${base}/new?day=${day}`}>Add a booking</ButtonLink>}</PageHead>
      <Views base={base} now="Calendar" />
      <div className="mb-5 flex flex-wrap items-end gap-x-6 gap-y-4">
        <h2 className="mr-auto text-3xl" aria-live="polite">{week ? datesText(days[0], days[6]) : monthName(month)}</h2>
        <form className="flex items-end gap-2">
          <input type="hidden" name="view" value={week ? "week" : "month"} />
          <input type="hidden" name="day" value={day} />
          <Pick label="Model" name="model" defaultValue={model} empty="Everyone" options={models.map((m) => ({ value: m.id, name: m.name }))} />
          <Button type="submit" small look="quiet">Show</Button>
        </form>
        <nav aria-label="Calendar" className="flex flex-wrap gap-2">
          <Link href={link(day, "month")} aria-current={!week || undefined} className={tab}>Month</Link>
          <Link href={link(day, "week")} aria-current={week || undefined} className={tab}>Week</Link>
          <Link href={step(-1)} className={tab}>Earlier</Link>
          <Link href={link(today)} className={tab}>Today</Link>
          <Link href={step(1)} className={tab}>Later</Link>
        </nav>
      </div>
      {bookings.length === MOST_IN_CALENDAR && <p className="mb-4 font-semibold">There are too many bookings to show them all. Choose a model or look at one week.</p>}
      {bookings.length === 0 && <p className="mb-4">Nothing booked {week ? "this week" : "this month"}. Cancelled bookings aren’t shown.</p>}
      {/* On a phone the grid becomes a list of the days that have something on. */}
      <ol className="grid gap-1.5 md:grid-cols-7">
        {!week && inMonth.lead > 0 && <li aria-hidden className="max-md:hidden" style={{ gridColumn: `span ${inMonth.lead}` }} />}
        {days.map((date) => {
          const on = bookings.filter((b) => b.starts_on! <= date && (b.ends_on ?? b.starts_on!) >= date);
          const shown = week ? on : on.slice(0, PER_DAY);
          return (
            <li key={date} aria-current={date === today ? "date" : undefined} className={cn("rounded-[10px] bg-card p-2 aria-[current]:inset-ring-2 aria-[current]:inset-ring-red", week ? "md:min-h-[320px]" : "md:min-h-[120px]", on.length === 0 && date !== today && "max-md:hidden")}>
              <Link href={link(date, "week")} aria-label={dayName(date)} className="inline-flex min-h-8 items-center px-1 font-semibold hover:underline">
                <span className="md:hidden">{dayName(date)}</span>
                <span className="max-md:hidden">{dayName(date).slice(0, 3)} {Number(date.slice(8))}</span>
              </Link>
              <ul className="grid gap-1">{shown.map((booking) => <li key={booking.id}><Entry booking={booking} base={base} full={week} people={people[booking.id]} /></li>)}</ul>
              {on.length > shown.length && <Link href={link(date, "week")} className="inline-flex min-h-8 items-center px-1 text-[15px] font-semibold underline">{on.length - shown.length} more</Link>}
            </li>
          );
        })}
      </ol>
      <details className="mt-8 rounded-[14px] border border-line bg-field p-5">
        <summary className="cursor-pointer text-xl font-semibold">Follow this calendar on your phone or computer</summary>
        <div className="mt-4 max-w-[640px]">
          <LinkMaker path={`${member.org.handle}/calendar-links`} links={links} today={today} suggested={addDays(today, 365)} warning="Calendars that use it stop getting changes.">
            <p>Make a link, then add it in Google Calendar (“From URL”), Apple Calendar (“New calendar subscription”) or Outlook (“Subscribe from web”). It has options and confirmed bookings, without fees, and keeps up with changes. How often it checks is up to the calendar app.</p>
          </LinkMaker>
        </div>
      </details>
    </>
  );
}

const Entry = ({ booking, base, full, people = [] }: { booking: BookingLine; base: string; full: boolean; people?: Shown[] }) => (
  <Link href={`${base}/${booking.id}`} className={cn("block rounded-lg border-l-4 bg-page px-2 py-1 text-[15px] leading-snug wrap-anywhere hover:underline", colours[booking.status])}>
    <b>{booking.title}</b>
    <span className="block text-soft">{booking.expired ? "Option ended" : statusNames[booking.status]}{full && booking.call_time && `, ${booking.call_time}`}</span>
    {full && booking.models && <span className="my-1 grid gap-1"><Faces people={people} most={3} />{booking.models}</span>}
    {full && booking.location && <span className="block text-soft">{booking.location}</span>}
  </Link>
);
