import type { ReactNode } from "react";
import { MemoView } from "@/components/studio/bookings/memo-view";
import { OwnAnswer } from "@/components/studio/models/own-answer";
import { Badge, Card } from "@/components/studio/ui";
import { nights, stayText } from "@/lib/platform/apartments/nights";
import { kindNames } from "@/lib/platform/appointments/clashes";
import { dayLines } from "@/lib/platform/bookings/day-times";
import { datesText, shortDay } from "@/lib/platform/bookings/days";
import { travelNames, travelPlaces, travelTimes } from "@/lib/platform/bookings/travel-words";
import { consentAsks } from "@/lib/platform/models/consent-words";
import type { OwnCasting, OwnJob, OwnWork } from "@/lib/platform/models/own-page";
import { moneyText } from "@/lib/platform/money";

/* What a model sees of their work. The private link and the signed-in pages show the same cards. */

/** `path` is where answers go: a private link's address, or the account's. */
type Props = { path: string; work: OwnWork };

/** One thing in a card's list. Its id lets other pages point straight at it. */
const Item = ({ id, children }: { id: string; children: ReactNode }) => <li id={id} className="scroll-mt-6 border-t border-line pt-5 first:border-0 first:pt-0">{children}</li>;
const Items = ({ children }: { children: ReactNode }) => <ul className="grid gap-6">{children}</ul>;
const Name = ({ children }: { children: ReactNode }) => <h3 className="text-xl wrap-anywhere">{children}</h3>;

export const Facts = ({ facts }: { facts: (string | null)[][] }) => {
  const known = facts.filter(([, value]) => value);
  return known.length > 0 && <dl className="mt-3 grid gap-x-5 gap-y-2 sm:grid-cols-[110px_1fr]">{known.map(([name, value]) => <div key={name} className="contents"><dt className="text-soft">{name}</dt><dd className="wrap-anywhere whitespace-pre-line">{value}</dd></div>)}</dl>;
};

export const Memos = ({ path, work: { memos } }: Props) => memos.length > 0 && (
  <Card title="Deal memos">
    <p className="mb-5 text-soft">What each job is and what you’ll be paid. Ask your agency about anything that isn’t clear before you say yes. Your answer can’t be changed afterwards.</p>
    <Items>
      {memos.map(({ id, memo, state, note }) => (
        <Item key={id} id={`memo-${id}`}>
          <MemoView memo={memo} />
          <OwnAnswer path={path} about="memo" id={id} what={memo.title} question="Do you agree to this job?" given={state === "yes" || state === "no" ? { answer: state, note } : null} final />
        </Item>
      ))}
    </Items>
  </Card>
);

export const Jobs = ({ path, work: { jobs } }: Props) => (
  <Card title="Coming up">
    {jobs.length ? <Items>{jobs.map((job) => <Job key={job.id} path={path} job={job} />)}</Items> : <p className="text-soft">Nothing booked yet.</p>}
  </Card>
);

function Job({ path, job }: { path: string; job: OwnJob }) {
  return (
    <Item id={`job-${job.id}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><Name>{job.title}</Name><Badge tone={job.status === "confirmed" ? "good" : "warn"}>{job.status === "confirmed" ? "Confirmed" : "On hold"}</Badge></div>
      <p className="mt-1 font-semibold">{datesText(job.starts_on, job.ends_on)}</p>
      {job.status === "option" && <p className="text-soft">Keep these days free. The client hasn’t confirmed yet.</p>}
      <Facts facts={[["Client", job.client], ["Call time", job.call_time], ["Where", job.location], ["Days that differ", dayLines(job.days).join("\n")], ["Notes", job.sheet_notes]]} />
      {job.schedule.length > 0 && <ol className="mt-3 grid gap-1">{job.schedule.map((s, i) => <li key={i} className="wrap-anywhere"><b className="font-semibold">{shortDay(s.day)} {s.time}</b> {s.what}{s.place && `, ${s.place}`}</li>)}</ol>}
      {job.travel.length > 0 && (
        <>
          <h4 className="mt-4 font-semibold">Your travel</h4>
          <ul className="mt-1 grid gap-2">{job.travel.map((trip, i) => <li key={i} className="wrap-anywhere"><b className="font-semibold">{travelTimes(trip)}</b> {[`${travelNames[trip.kind]}: ${trip.what}`, travelPlaces(trip)].filter(Boolean).join(", ")}{trip.reference && <span className="block text-soft">{`Reference ${trip.reference}`}</span>}</li>)}</ul>
        </>
      )}
      <OwnAnswer path={path} about="job" id={job.id} what={job.title} question="Can you do this?" given={job.reply} />
    </Item>
  );
}

export const Castings = ({ path, work: { castings } }: Props) => castings.length > 0 && (
  <Card title="Castings"><Items>{castings.map((casting) => <Casting key={casting.id} path={path} casting={casting} />)}</Items></Card>
);
const Casting = ({ path, casting }: { path: string; casting: OwnCasting }) => (
  <Item id={`casting-${casting.id}`}>
    <Name>{casting.title}</Name>
    <Facts facts={[["Your time", casting.slot], ["Role", casting.role], ["Looking for", casting.needs], ["Where", casting.location], ["Shoot", casting.shoot_from && datesText(casting.shoot_from, casting.shoot_to)]]} />
    <OwnAnswer path={path} about="casting" id={casting.id} what={casting.title} question="Can you come?" given={casting.reply} />
  </Item>
);

export const Consents = ({ path, work: { consents } }: Props) => consents.length > 0 && (
  <Card title="Uses of your image">
    <p className="mb-5 text-soft">Nobody should do these without your yes. You can change a yes to a no here later. A no stays a no unless your agency asks again.</p>
    <Items>
      {consents.map((c) => (
        <Item key={c.id} id={`consent-${c.id}`}>
          <Name>{consentAsks[c.kind]}</Name>
          <Facts facts={[["Who", c.who], ["What for", c.what], ["Pay", c.pay], ["When", datesText(c.from_on, c.until)]]} />
          <OwnAnswer path={path} about="consent" id={c.id} what={consentAsks[c.kind].toLowerCase()} question="Do you agree to this?" given={c.answer && { answer: c.answer, note: c.note }} final={c.answer === "no"} />
        </Item>
      ))}
    </Items>
  </Card>
);

/** Things to turn up to that need no answer, and where they're staying. */
export const Plans = ({ work: { appointments, tests, stays, currency } }: Pick<Props, "work">) => (
  <>
    {appointments.length > 0 && (
      <Card title="Go-sees and appointments">
        <Items>{appointments.map((item) => <Item key={item.id} id={`appointment-${item.id}`}><Name>{kindNames[item.kind]}{item.client && ` with ${item.client}`}</Name><Facts facts={[["When", `${shortDay(item.day)}, ${item.starts}${item.ends && ` to ${item.ends}`}`], ["Where", item.place], ["Ask for", item.meet], ["Good to know", item.for_model]]} /></Item>)}</Items>
      </Card>
    )}
    {tests.length > 0 && (
      <Card title="Test shoots">
        <Items>{tests.map((test) => <Item key={test.id} id={`test-${test.id}`}><Name>{test.title}</Name><Facts facts={[["When", `${shortDay(test.day)}${test.call_time && ` at ${test.call_time}`}`], ["Where", test.place], ["With", test.people], ["Going with you", test.chaperone], ["The pictures", test.use_agreed || "Ask your agency how these can be used"], ["Good to know", test.for_models]]} /></Item>)}</Items>
      </Card>
    )}
    {stays.length > 0 && (
      <Card title="Where you’re staying">
        <Items>{stays.map((stay) => <Item key={stay.id} id={`stay-${stay.id}`}><Name>{stay.place}</Name><Facts facts={[["When", stayText(stay)], ["Address", stay.address], ["Getting in", stay.arriving], ["Price", stay.night_price ? `${moneyText(stay.night_price, currency)} a night, ${moneyText(stay.night_price * nights(stay), currency)} in all` : "Free"]]} /></Item>)}</Items>
      </Card>
    )}
  </>
);
