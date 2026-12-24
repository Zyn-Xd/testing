import type { Metadata } from "next";
import Link from "next/link";
import { Pick } from "@/components/studio/pick";
import { Fold, Press, SaveForm } from "@/components/studio/save-form";
import { KeepFresh } from "@/components/studio/shoots/keep-fresh";
import { Badge, Button, ButtonLink, Card, Empty, Input, PageHead, tab } from "@/components/studio/ui";
import { dayName, isDay } from "@/lib/format";
import { addDays, shortDay, todayIn } from "@/lib/platform/bookings/days";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { type DayJob, shootsOn } from "@/lib/platform/shoots/on-the-day";
import { clockIn, lateness, stepNames, stepsLeft, whenSaid } from "@/lib/platform/shoots/steps";
import { lengthText } from "@/lib/platform/bookings/hours";

export const metadata: Metadata = { title: "Today’s shoots" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<{ day?: string | string[] }> };
const link = "font-semibold wrap-anywhere underline underline-offset-4";

export default async function Page({ params, searchParams }: Props) {
  const { org, role } = await pageMember((await params).org);
  const now = { day: todayIn(org.timezone), clock: clockIn(org.timezone, Date.now()) };
  const asked = (await searchParams).day;
  const day = isDay(asked) && asked > "1970-02" && asked < "9990" ? asked : now.day;
  const isToday = day === now.day;
  const { jobs, more } = await shootsOn(org.id, day);
  const base = `/studio/${org.handle}`;
  const to = (on: string) => (on === now.day ? `${base}/bookings/today` : `${base}/bookings/today?day=${on}`);
  const canNote = can(role, "write") && day <= now.day;
  const late = (job: DayJob, person: DayJob["people"][number]) => lateness({ said: person.said, call: job.call_time, day, now, over: job.status === "done" });
  const missing = jobs.flatMap((job) => job.people.filter((person) => late(job, person)?.kind === "waiting").map((person) => ({ job, person })));
  return (
    <>
      <PageHead title={isToday ? "Today’s shoots" : `Shoots on ${shortDay(day)}`} note={isToday ? `${dayName(day)}. It’s ${now.clock} now.` : dayName(day)}><ButtonLink href={`${base}/bookings`} look="quiet">All bookings</ButtonLink></PageHead>
      {isToday && <KeepFresh />}
      <form className="mb-5 flex flex-wrap items-end gap-3">
        <Input key={day} label="Day" name="day" type="date" required defaultValue={day} />
        <Button type="submit" small look="quiet">Show</Button>
        <nav aria-label="Other days" className="flex flex-wrap gap-1"><Link href={to(addDays(day, -1))} className={tab}>Day before</Link>{!isToday && <Link href={to(now.day)} className={tab}>Today</Link>}<Link href={to(addDays(day, 1))} className={tab}>Day after</Link></nav>
      </form>
      {missing.length > 0 && (
        <div className="mb-5 rounded-[10px] border border-error p-4">
          <p className="font-semibold text-error">{missing.length === 1 ? "One person hasn’t said they’re there, and their call time has passed" : `${missing.length} people haven’t said they’re there, and their call time has passed`}</p>
          <ul>{missing.map(({ job, person }) => <li key={job.id + person.model_id} className="wrap-anywhere"><a href={`#shoot-${job.id}`} className={link}>{person.name}</a>{`, ${job.title}, ${job.call_time}`}</li>)}</ul>
        </div>
      )}
      <div className="grid gap-5">
        {jobs.map((job) => (
          <Card key={job.id}>
            <div id={`shoot-${job.id}`} className="scroll-mt-6">
              <div className="flex flex-wrap items-baseline justify-between gap-x-5"><h2 className="text-2xl"><Link href={`${base}/bookings/${job.id}`} className="wrap-anywhere underline underline-offset-4">{job.title}</Link></h2><p className="font-semibold">{job.call_time ? `Call time ${job.call_time}` : "No call time set"}</p></div>
              <p className="whitespace-pre-line wrap-anywhere text-soft">{[job.client, job.location || "No place set"].filter(Boolean).join(", ")}</p>
              {job.plan.length > 0 && <details className="mt-1"><summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold underline underline-offset-4">Plan for the day</summary><ol className="grid gap-1 pb-2">{job.plan.map((line, i) => <li key={i} className="wrap-anywhere"><b className="font-semibold">{line.time}</b> {line.what}{line.place && `, ${line.place}`}</li>)}</ol></details>}
              <ul className="mt-3">
                {job.people.map((person) => {
                  const behind = late(job, person);
                  const last = person.said.at(-1);
                  const left = stepsLeft(person.said);
                  const about = `${person.name}, ${job.title}`;
                  const body = { job: job.id, model: person.model_id, day };
                  return (
                    <li key={person.model_id} className="border-t border-line py-3">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <Link href={`${base}/models/${person.model_id}`} className={link}>{person.name}</Link>
                        {last ? <Badge tone={last.step === "way" ? "warn" : "good"}>{stepNames[last.step]}</Badge> : <Badge>{day > now.day ? "Not yet" : "Nothing said"}</Badge>}
                        {behind && <Badge tone={behind.kind === "waiting" ? "bad" : "warn"}>{behind.kind === "waiting" ? `Late: ${lengthText(behind.after)} after the call time` : `Came ${lengthText(behind.after)} after the call time`}</Badge>}
                      </div>
                      {person.said.length > 0 && <p className="text-soft wrap-anywhere">{person.said.map((mark) => `${stepNames[mark.step]} ${whenSaid(mark, person.said)}${mark.by_agency ? ` (noted by ${mark.who ?? "someone who has left"})` : ""}`).join(", ")}</p>}
                      {canNote && (
                        <div className="flex flex-wrap items-start gap-x-3">
                          {isToday && left.map((step) => <Press key={step} path={`${org.handle}/bookings/today`} method="POST" body={{ ...body, step }} about={about}>{stepNames[step]}</Press>)}
                          {last && <Press path={`${org.handle}/bookings/today/${last.id}`} ask={`Take off “${stepNames[last.step]}” for ${person.name}?`} about={about}>{`Take off “${stepNames[last.step]}”`}</Press>}
                          {left.length > 0 && (
                            <Fold title={isToday ? "At another time" : "Note it afterwards"}>
                              <SaveForm path={`${org.handle}/bookings/today`} button="Note it" className="flex flex-wrap items-end gap-3">
                                {Object.entries(body).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
                                <Pick label="What" name="step" options={left.map((step) => ({ value: step, name: stepNames[step] }))} />
                                <Input label="At" name="clock" type="time" required />
                              </SaveForm>
                            </Fold>
                          )}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </Card>
        ))}
        {jobs.length === 0 && <Empty><p>{isToday ? "No confirmed shoots today." : "No confirmed shoots on this day."}</p></Empty>}
        {more && <p className="font-semibold">Only the first 100 shoots show here.</p>}
        <p className="max-w-[70ch] text-soft">Models say this themselves from their account, or you note it when they phone. Nobody’s location is asked for or kept, so “Here” means they said so. A day can have its own call time, which you set on the booking.</p>
      </div>
    </>
  );
}
