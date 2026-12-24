import Link from "next/link";
import type { ReactNode } from "react";
import { BranchPick } from "@/components/studio/branches";
import { Checklist } from "@/components/studio/bookings/checklist";
import { ContactsForm } from "@/components/studio/bookings/contacts-form";
import { CopyBooking } from "@/components/studio/bookings/copy-booking";
import { DeleteBooking } from "@/components/studio/bookings/delete-booking";
import { ModelsPart } from "@/components/studio/bookings/models-part";
import { TravelForm } from "@/components/studio/bookings/travel";
import { ScheduleForm } from "@/components/studio/bookings/schedule-form";
import { DaysForm } from "@/components/studio/bookings/days-form";
import { ShareLinks } from "@/components/studio/bookings/share-links";
import { StatusBadge } from "@/components/studio/bookings/status-badge";
import { StatusMoves } from "@/components/studio/bookings/status-moves";
import { Comments } from "@/components/studio/comments";
import { Files } from "@/components/studio/files";
import { WrapUp } from "@/components/studio/shoots/wrap-up";
import { ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { addDays, datesText, daysBetween, optionRuns, rankName, todayIn } from "@/lib/platform/bookings/days";
import { type Busy, busyOn } from "@/lib/platform/bookings/free";
import { dayLines } from "@/lib/platform/bookings/day-times";
import { travelOf } from "@/lib/platform/bookings/travel";
import { travelNames, travelPlaces, travelTimes } from "@/lib/platform/bookings/travel-words";
import { orMissing } from "@/lib/platform/bookings/missing";
import { loadBooking } from "@/lib/platform/bookings/queries";
import type { Booking } from "@/lib/platform/bookings/types";
import { listBranches } from "@/lib/platform/branches";
import { listCore } from "@/lib/platform/core";
import { talkAbout } from "@/lib/platform/comments";
import { bookingWarnings } from "@/lib/platform/money/credit-terms";
import { listFiles } from "@/lib/platform/files/files";
import { facesOf } from "@/lib/platform/models/faces";
import { askOn } from "@/lib/platform/clients/asks";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { wrapUp } from "@/lib/platform/shoots/wrap-up";
import { recordTitle } from "@/lib/platform/tab";

export const generateMetadata = recordTitle("jobs", "Booking");

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const member = await pageMember(handle);
  const { org, role } = member;
  const [booking, everyone, branches] = await Promise.all([orMissing(loadBooking(member, id)), listCore("models", org.id), listBranches(org.id)]);
  const canWrite = can(role, "write");
  const nobody: Busy = { away: [], booked: [] };
  const [travel, busy, faces, talk, files] = await Promise.all([travelOf(org.id, booking.id), booking.starts_on && booking.status !== "cancelled" ? busyOn(member, booking.id, booking.starts_on, booking.ends_on ?? booking.starts_on) : nobody, facesOf(org, booking.models.map((m) => m.model_id)), talkAbout(member, "job", booking.id), canWrite ? listFiles(member, "job", booking.id) : []]);
  const today = todayIn(org.timezone);
  const credit = canWrite && (booking.status === "enquiry" || booking.status === "option") ? await bookingWarnings(member, booking.client_id) : [];
  const asked = canWrite && booking.status === "option" ? await askOn(member, booking.id) : null;
  const missing = await wrapUp(member, booking, today);
  const base = `/studio/${org.handle}/bookings`;
  const path = `${org.handle}/bookings/${booking.id}`;
  const away = busy.away.filter((dates) => booking.models.some((m) => m.model_id === dates.model_id));
  const awayText = (dates: (typeof away)[number]) => `${dates.name} can’t work ${datesText(dates.starts_on, dates.ends_on)}${dates.note ? ` (${dates.note})` : ""}.`;
  const nameNow = (m: { id: string; name: string }) => (busy.booked.includes(m.id) ? `${m.name} (already booked)` : busy.away.some((dates) => dates.model_id === m.id) ? `${m.name} (away)` : m.name);
  const behind = booking.models.flatMap((model) =>
    optionRuns(booking.options.filter((o) => o.model_id === model.model_id))
      .filter((run) => run.state === "live" && run.rank > 1)
      .map((run) => `${model.name} is only ${rankName(run.rank).toLowerCase()} on ${datesText(run.from, run.to)}. Someone else is ahead.`),
  );
  const others = everyone.filter((m) => m.status === "active" && !booking.models.some((on) => on.model_id === m.id)).map((m) => ({ value: m.id, name: nameNow(m) }));
  const afterwards = addDays(booking.ends_on ?? booking.starts_on ?? today, 7);
  return (
    <>
      <PageHead title={booking.title} note={datesText(booking.starts_on, booking.ends_on)}>
        <ButtonLink look="quiet" href={`${base}/${booking.id}/sheet`}>Call sheet</ButtonLink>
        {booking.starts_on && <ButtonLink look="quiet" icon="calendar" href={`/api/studio/${path}/calendar`}>Calendar file</ButtonLink>}
        {can(role, "money") && booking.models.length > 0 && <ButtonLink look="quiet" href={`${base}/${booking.id}/memos`}>Deal memos</ButtonLink>}
        {can(role, "money") && <ButtonLink look="quiet" href={`/studio/${org.handle}/money/bookings/${booking.id}`}>What it made</ButtonLink>}
        {booking.models.length > 0 && <ButtonLink look="quiet" href={`${base}/${booking.id}/hours`}>Hours</ButtonLink>}
        {canWrite && <ButtonLink look="quiet" href={`/studio/${org.handle}/messages/write?job=${booking.id}`}>Write a message</ButtonLink>}
        {canWrite && booking.models.length > 1 && <ButtonLink look="quiet" href={`/studio/${org.handle}/inbox/new?job=${booking.id}`}>Message everyone</ButtonLink>}
        {canWrite && <CopyBooking handle={org.handle} id={booking.id} schedule={booking.schedule.length > 0} />}
        {canWrite && <ButtonLink href={`${base}/${booking.id}/edit`}>Edit</ButtonLink>}
      </PageHead>
      <div className="mb-6 grid gap-4">
        <p><StatusBadge status={booking.status} expired={booking.status === "option" && booking.option_until !== null && booking.option_until < today} /></p>
        {asked && (
          <div className="rounded-[10px] border border-line bg-field p-4">
            <p className="font-semibold wrap-anywhere">{`${asked.asked_by} at ${asked.client} ${asked.kind === "confirm" ? "asks you to confirm this booking." : "doesn’t need these dates any more."}`}</p>
            <p className="text-soft">{asked.kind === "confirm" ? "Confirming it answers them." : "Cancelling it answers them."} <Link href={`/studio/${org.handle}/clients/asks`} className="underline underline-offset-4">Or turn it down</Link></p>
          </div>
        )}
        {booking.clashes.length > 0 && (
          <div className="rounded-[10px] border border-error p-4">
            <p className="font-semibold text-error">These dates clash with a confirmed booking</p>
            <ul>{booking.clashes.map((c) => <li key={c.job_id + c.model_id}>{c.name}: <Link href={`${base}/${c.job_id}`} className="font-semibold underline">{c.title}</Link>, {datesText(c.starts_on, c.ends_on)}</li>)}</ul>
          </div>
        )}
        {away.length > 0 && booking.status !== "done" && (
          <div className="rounded-[10px] border border-line bg-card p-4">
            <p className="font-semibold">Someone is away on these dates</p>
            <ul>{away.map((dates) => <li key={dates.model_id + dates.starts_on} className="wrap-anywhere">{awayText(dates)}</li>)}</ul>
          </div>
        )}
        {canWrite && branches.length > 0 && <BranchPick handle={org.handle} kind="jobs" id={booking.id} now={booking.branch_id} branches={branches} />}
        {canWrite && <StatusMoves key={booking.status} path={path} status={booking.status} today={today} warnings={[...credit, ...away.map(awayText), ...behind]} />}
      </div>
      {missing && <div className="mb-5"><WrapUp handle={org.handle} missing={missing} /></div>}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Details booking={booking} branch={branches.length ? (branches.find(({ id }) => id === booking.branch_id)?.name ?? "") : null} />
        <Card title="Models"><ModelsPart path={path} status={booking.status} today={today} currency={org.currency} canWrite={canWrite} canMoney={can(role, "money")} models={booking.models} faces={faces} options={booking.options} optionUntil={booking.option_until} others={others} /></Card>
        {booking.starts_on && booking.ends_on && booking.ends_on > booking.starts_on && (
          <Card title="Day by day">{canWrite ? <DaysForm key={`${booking.starts_on} ${booking.ends_on}`} path={path} usual={booking} start={everyDay(booking.starts_on, booking.ends_on).map((day) => booking.days.find((one) => one.day === day) ?? { day, call_time: "", location: "" })} /> : <Lines empty="Every day is as in the details.">{dayLines(booking.days).map((line) => <li key={line} className="wrap-anywhere">{line}</li>)}</Lines>}</Card>
        )}
        <Card title="Schedule">{canWrite ? <ScheduleForm path={path} start={booking.schedule} firstDay={booking.starts_on ?? today} /> : <Lines empty="Nothing planned yet.">{booking.schedule.map((s, i) => <li key={i}><b>{datesText(s.day, null)} {s.time}</b> {s.what}{s.place && `, ${s.place}`}</li>)}</Lines>}</Card>
        <Card title="Travel and hotels">{canWrite ? <TravelForm key={booking.models.map((m) => m.model_id).join()} path={path} start={travel} firstDay={booking.starts_on ?? today} models={booking.models.map((m) => ({ value: m.model_id, name: m.name }))} /> : <Lines empty="None yet.">{travel.map((t, i) => <li key={i} className="wrap-anywhere"><b>{travelTimes(t)}</b> {[`${travelNames[t.kind]}: ${t.what}`, travelPlaces(t), booking.models.find((m) => m.model_id === t.model_id)?.name].filter(Boolean).join(", ")}</li>)}</Lines>}</Card>
        <Card title="Contacts on the day">{canWrite ? <ContactsForm path={path} start={booking.contacts} /> : <Lines empty="Nobody yet.">{booking.contacts.map((c, i) => <li key={i} className="wrap-anywhere"><b>{c.name}</b>{[c.role, c.phone, c.email].filter(Boolean).map((part) => `, ${part}`)}</li>)}</Lines>}</Card>
        <Card title="Checklists">
          <div className="grid gap-8">
            <Checklist path={path} kind="wardrobe" title="Wardrobe" items={booking.items.filter((i) => i.kind === "wardrobe")} canWrite={canWrite} />
            <Checklist path={path} kind="packing" title="Packing" items={booking.items.filter((i) => i.kind === "packing")} canWrite={canWrite} />
          </div>
        </Card>
        {canWrite && <Card title="Share the call sheet"><ShareLinks path={path} links={booking.shares} today={today} suggested={afterwards > today ? afterwards : addDays(today, 7)} /></Card>}
        {canWrite && <div id="files" className="scroll-mt-6"><Files handle={org.handle} about="job" record={booking.id} files={files} today={today} canMoney={can(role, "money")} /></div>}
        <Comments {...talk} handle={org.handle} about="job" record={booking.id} me={member.user.id} timezone={org.timezone} canWrite={canWrite} canManage={can(role, "manage")} />
        <History booking={booking} timezone={org.timezone} />
      </div>
      {canWrite && <div className="mt-8"><DeleteBooking handle={org.handle} id={booking.id} title={booking.title} /></div>}
    </>
  );
}

const everyDay = (from: string, to: string) => Array.from({ length: daysBetween(from, to) + 1 }, (_, i) => addDays(from, i));
const Lines = ({ empty, children }: { empty: string; children: ReactNode[] }) => (children.length ? <ul className="grid gap-2">{children}</ul> : <p className="text-soft">{empty}</p>);

function Details({ booking, branch }: { booking: Booking; branch: string | null }) {
  const facts = [
    ["Client", booking.client], ...(branch === null ? [] : [["Branch", branch]]), ["Call time", booking.call_time], ["Location", booking.location],
    ["Media", booking.usage_media], ["Territory", booking.usage_territory], ["Length of use", booking.usage_length], ["Last day of use", booking.usage_until && datesText(booking.usage_until, null)],
    ["Private notes", booking.notes], ["Call sheet notes", booking.sheet_notes],
  ];
  return <Card title="Details"><dl className="grid gap-3">{facts.map(([name, value]) => <div key={name}><dt className="text-[15px] text-soft">{name}</dt><dd className="whitespace-pre-wrap wrap-anywhere">{value || "Not set"}</dd></div>)}</dl></Card>;
}

function History({ booking, timezone }: { booking: Booking; timezone: string }) {
  const when = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  return (
    <Card title="History">
      {booking.history.length === 0 && <p className="text-soft">Changes from now on show here.</p>}
      <ol className="grid max-h-[520px] gap-4 overflow-y-auto" tabIndex={0} aria-label="History, newest first">
        {booking.history.map((line) => (
          <li key={line.id}>
            <b>{line.action}</b>
            {line.detail && <p className="text-[15px] whitespace-pre-wrap wrap-anywhere">{line.detail}</p>}
            <p className="text-[15px] text-soft">{line.who ?? "Someone who has left"}, {when.format(line.created_at)}</p>
          </li>
        ))}
      </ol>
    </Card>
  );
}
