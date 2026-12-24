import type { Metadata } from "next";
import { SaySteps } from "@/components/me/say-step";
import { Facts } from "@/components/me/work";
import { Press } from "@/components/studio/save-form";
import { KeepFresh } from "@/components/studio/shoots/keep-fresh";
import { Badge, ButtonLink, Card, Empty, PageHead } from "@/components/studio/ui";
import { dayName } from "@/lib/format";
import { shortDay } from "@/lib/platform/bookings/days";
import { pageModel } from "@/lib/platform/me/visit";
import { nextShoot, ownShoots } from "@/lib/platform/shoots/on-the-day";
import { stepNames, stepsLeft, TAKE_BACK_STEP, whenSaid } from "@/lib/platform/shoots/steps";

export const metadata: Metadata = { title: "Today" };

export default async function Page({ params }: { params: Promise<{ model: string }> }) {
  const visit = await pageModel((await params).model);
  const jobs = await ownShoots(visit);
  const next = jobs.length ? null : await nextShoot(visit);
  const base = `/me/${visit.model_id}`;
  const path = `me/${visit.model_id}/day`;
  const from = Date.now() - TAKE_BACK_STEP;
  return (
    <>
      <PageHead title="Today" note={dayName(visit.today)} />
      <KeepFresh />
      <div className="grid gap-5">
        {jobs.map((job) => {
          const left = stepsLeft(job.said);
          const last = job.said.at(-1);
          return (
            <Card key={job.day + job.id} title={job.title}>
              {job.day !== visit.today && <p className="mb-2 font-semibold">{`Last night’s shoot, ${shortDay(job.day)}. Say when you’ve finished.`}</p>}
              <Facts facts={[["Call time", job.call_time], ["Where", job.location], ["Client", job.client]]} />
              {job.plan.length > 0 && <ol className="mt-3 grid gap-1">{job.plan.map((line, i) => <li key={i} className="wrap-anywhere"><b className="font-semibold">{line.time}</b> {line.what}{line.place && `, ${line.place}`}</li>)}</ol>}
              {job.said.length > 0 && (
                <ul className="mt-4 grid gap-1" aria-label="What you’ve said">
                  {job.said.map((mark) => <li key={mark.id} className="flex min-h-11 flex-wrap items-center gap-x-3"><Badge tone="good">{stepNames[mark.step]}</Badge><span>{`${whenSaid(mark, job.said)}${mark.by_agency ? `, noted by ${visit.org}` : ""}`}</span>{mark === last && mark.by_agency === 0 && mark.created_at > from && <Press path={`${path}/${mark.id}`} about={`${stepNames[mark.step]}, ${job.title}`}>Undo</Press>}</li>)}
                </ul>
              )}
              <p className="mt-2"><a href={`${base}/work/${job.id}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4" aria-label={`Full itinerary: ${job.title}`}>Full itinerary</a></p>
              {left.length > 0 ? <SaySteps path={path} job={job.id} day={job.day} about={job.title} left={left} /> : <p className="mt-4">{job.day === visit.today ? "That’s everything for today." : "That’s everything for last night."} <a href={`${base}/hours`} className="font-semibold underline underline-offset-4">Send your hours</a></p>}
            </Card>
          );
        })}
        {jobs.length === 0 && <Empty><p>{next ? `You have no confirmed job today. The next one is ${next.title}, ${shortDay(next.starts_on)}.` : "You have no confirmed job today."}</p><p className="mt-4"><ButtonLink href={`${base}/work`} look="quiet" small>See your work</ButtonLink></p></Empty>}
        <p className="text-soft">{`${visit.org} sees what you tap and the time. Your location is never asked for or kept. You can undo the last tap for 10 minutes. If you’re late or lost, call them.`}</p>
      </div>
    </>
  );
}
