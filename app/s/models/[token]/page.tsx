import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MemoView } from "@/components/studio/bookings/memo-view";
import { OwnAnswer } from "@/components/studio/models/own-answer";
import { OwnDates } from "@/components/studio/models/own-dates";
import { Badge, Card } from "@/components/studio/ui";
import { kindNames } from "@/lib/platform/appointments/clashes";
import { nights, stayText } from "@/lib/platform/apartments/nights";
import { datesText, shortDay } from "@/lib/platform/bookings/days";
import { travelNames, travelPlaces, travelTimes } from "@/lib/platform/bookings/travel-words";
import { moneyText } from "@/lib/platform/money";
import { consentAsks } from "@/lib/platform/models/consent-words";
import { loadOwnPage, type OwnCasting, type OwnJob } from "@/lib/platform/models/own-page";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your bookings", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const page = await loadOwnPage(token);
  if (!page) notFound();
  return (
    <main className="mx-auto grid max-w-[760px] gap-5 px-[max(4vw,18px)] py-10">
      <header>
        <h1 className="text-[38px] wrap-anywhere">{page.name}</h1>
        <p className="mt-1 text-soft">Your work with {page.org}. This page is private and works until {shortDay(page.until)}, so don’t pass the link on.</p>
      </header>
      {page.memos.length > 0 && (
        <Card title="Deal memos">
          <p className="mb-5 text-soft">What each job is and what you’ll be paid. Ask your agency about anything that isn’t clear before you say yes. Your answer can’t be changed afterwards.</p>
          <ul className="grid gap-7">{page.memos.map(({ id, memo, state, note }) => <li key={id} className="border-t border-line pt-5 first:border-0 first:pt-0"><MemoView memo={memo} /><OwnAnswer token={token} about="memo" id={id} what={memo.title} question="Do you agree to this job?" given={state === "yes" || state === "no" ? { answer: state, note } : null} final /></li>)}</ul>
        </Card>
      )}
      <Card title="Coming up">
        {page.jobs.length ? <ul className="grid gap-6">{page.jobs.map((job) => <Job key={job.id} token={token} job={job} />)}</ul> : <p className="text-soft">Nothing booked yet.</p>}
      </Card>
      {page.castings.length > 0 && <Card title="Castings"><ul className="grid gap-6">{page.castings.map((casting) => <Casting key={casting.id} token={token} casting={casting} />)}</ul></Card>}
      {page.consents.length > 0 && (
        <Card title="Uses of your image">
          <p className="mb-5 text-soft">Nobody should do these without your yes. You can change a yes to a no here later. A no stays a no unless your agency asks again.</p>
          <ul className="grid gap-6">{page.consents.map((c) => <li key={c.id} className="border-t border-line pt-5 first:border-0 first:pt-0"><h3 className="text-xl">{consentAsks[c.kind]}</h3><Facts facts={[["Who", c.who], ["What for", c.what], ["Pay", c.pay], ["When", datesText(c.from_on, c.until)]]} /><OwnAnswer token={token} about="consent" id={c.id} what={consentAsks[c.kind].toLowerCase()} question="Do you agree to this?" given={c.answer && { answer: c.answer, note: c.note }} final={c.answer === "no"} /></li>)}</ul>
        </Card>
      )}
      {page.appointments.length > 0 && (
        <Card title="Go-sees and appointments">
          <ul className="grid gap-6">{page.appointments.map((item) => <li key={item.id} className="border-t border-line pt-5 first:border-0 first:pt-0"><h3 className="text-xl wrap-anywhere">{kindNames[item.kind]}{item.client && ` with ${item.client}`}</h3><Facts facts={[["When", `${shortDay(item.day)}, ${item.starts}${item.ends && ` to ${item.ends}`}`], ["Where", item.place], ["Ask for", item.meet], ["Good to know", item.for_model]]} /></li>)}</ul>
        </Card>
      )}
      {page.tests.length > 0 && (
        <Card title="Test shoots">
          <ul className="grid gap-6">{page.tests.map((test) => <li key={test.id} className="border-t border-line pt-5 first:border-0 first:pt-0"><h3 className="text-xl wrap-anywhere">{test.title}</h3><Facts facts={[["When", `${shortDay(test.day)}${test.call_time && ` at ${test.call_time}`}`], ["Where", test.place], ["With", test.people], ["Going with you", test.chaperone], ["The pictures", test.use_agreed || "Ask your agency how these can be used"], ["Good to know", test.for_models]]} /></li>)}</ul>
        </Card>
      )}
      {page.stays.length > 0 && (
        <Card title="Where you’re staying">
          <ul className="grid gap-6">{page.stays.map((stay) => <li key={stay.id} className="border-t border-line pt-5 first:border-0 first:pt-0"><h3 className="text-xl wrap-anywhere">{stay.place}</h3><Facts facts={[["When", stayText(stay)], ["Address", stay.address], ["Getting in", stay.arriving], ["Price", stay.night_price ? `${moneyText(stay.night_price, page.currency)} a night, ${moneyText(stay.night_price * nights(stay), page.currency)} in all` : "Free"]]} /></li>)}</ul>
        </Card>
      )}
      <Card title="Dates you can’t work"><OwnDates token={token} dates={page.dates} today={page.today} /></Card>
    </main>
  );
}

const Facts = ({ facts }: { facts: (string | null)[][] }) => {
  const known = facts.filter(([, value]) => value);
  return known.length > 0 && <dl className="mt-3 grid gap-x-5 gap-y-2 sm:grid-cols-[110px_1fr]">{known.map(([name, value]) => <div key={name} className="contents"><dt className="text-soft">{name}</dt><dd className="wrap-anywhere whitespace-pre-line">{value}</dd></div>)}</dl>;
};

const Casting = ({ token, casting }: { token: string; casting: OwnCasting }) => (
  <li className="border-t border-line pt-5 first:border-0 first:pt-0">
    <h3 className="text-xl wrap-anywhere">{casting.title}</h3>
    <Facts facts={[["Your time", casting.slot], ["Role", casting.role], ["Looking for", casting.needs], ["Where", casting.location], ["Shoot", casting.shoot_from && datesText(casting.shoot_from, casting.shoot_to)]]} />
    <OwnAnswer token={token} about="casting" id={casting.id} what={casting.title} question="Can you come?" given={casting.reply} />
  </li>
);

function Job({ token, job }: { token: string; job: OwnJob }) {
  return (
    <li className="border-t border-line pt-5 first:border-0 first:pt-0">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h3 className="text-xl wrap-anywhere">{job.title}</h3><Badge tone={job.status === "confirmed" ? "good" : "warn"}>{job.status === "confirmed" ? "Confirmed" : "On hold"}</Badge></div>
      <p className="mt-1 font-semibold">{datesText(job.starts_on, job.ends_on)}</p>
      {job.status === "option" && <p className="text-soft">Keep these days free. The client hasn’t confirmed yet.</p>}
      <Facts facts={[["Client", job.client], ["Call time", job.call_time], ["Where", job.location], ["Notes", job.sheet_notes]]} />
      {job.schedule.length > 0 && <ol className="mt-3 grid gap-1">{job.schedule.map((s, i) => <li key={i} className="wrap-anywhere"><b className="font-semibold">{shortDay(s.day)} {s.time}</b> {s.what}{s.place && `, ${s.place}`}</li>)}</ol>}
      {job.travel.length > 0 && <><h4 className="mt-4 font-semibold">Your travel</h4><ul className="mt-1 grid gap-2">{job.travel.map((trip, i) => <li key={i} className="wrap-anywhere"><b className="font-semibold">{travelTimes(trip)}</b> {[`${travelNames[trip.kind]}: ${trip.what}`, travelPlaces(trip)].filter(Boolean).join(", ")}{trip.reference && <span className="block text-soft">{`Reference ${trip.reference}`}</span>}</li>)}</ul></>}
      <OwnAnswer token={token} about="job" id={job.id} what={job.title} question="Can you do this?" given={job.reply} />
    </li>
  );
}
