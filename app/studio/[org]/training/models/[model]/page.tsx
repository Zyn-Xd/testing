import Link from "next/link";
import type { ReactNode } from "react";
import { Levels } from "@/components/me/training/levels";
import { Pick } from "@/components/studio/pick";
import { Fold, Press, SaveForm } from "@/components/studio/save-form";
import { LevelForm } from "@/components/studio/training/level-form";
import { ReachBadge, readText } from "@/components/studio/training/reach";
import { Area, Badge, ButtonLink, Card, Input, PageHead } from "@/components/studio/ui";
import { shortDay, todayIn } from "@/lib/platform/bookings/days";
import { orMissing } from "@/lib/platform/bookings/missing";
import { getCore } from "@/lib/platform/core";
import { pageMember } from "@/lib/platform/session";
import { whenText } from "@/lib/platform/team/time";
import { guidesOfModel } from "@/lib/platform/training/given";
import { type Goal, planOf, workOf } from "@/lib/platform/training/plans";

export const metadata = { title: "Training and plan" };
const row = "border-t border-line py-4 first:border-0 first:pt-0";
const Tick = ({ name, children }: { name: string; children: ReactNode }) => <label className="col-span-full flex min-h-11 items-center gap-2.5"><input type="checkbox" name={name} className="size-5 flex-none accent-ink" />{children}</label>;
const GoalFields = ({ goal }: { goal?: Goal }) => (
  <>
    <Input label="Goal" name="title" required maxLength={150} defaultValue={goal?.title} />
    <Input label="By when (optional)" name="by_on" type="date" defaultValue={goal?.by_on ?? ""} />
    <Area label="How to get there (optional)" name="detail" rows={3} maxLength={1000} className="col-span-full" defaultValue={goal?.detail} />
  </>
);
const FeedbackFields = ({ well = "", next = "" }: { well?: string; next?: string }) => (
  <>
    <Area label="What went well" name="went_well" rows={4} maxLength={3000} className="col-span-full" defaultValue={well} />
    <Area label="What to try next time" name="to_try" rows={4} maxLength={3000} className="col-span-full" defaultValue={next} />
  </>
);

export default async function Page({ params }: { params: Promise<{ org: string; model: string }> }) {
  const { org: handle, model: id } = await params;
  const member = await pageMember(handle, "write");
  const { org } = member;
  const model = await orMissing(getCore("models", org.id, id));
  const [guides, plan, work] = await Promise.all([guidesOfModel(org.id, id), planOf(member, id), workOf(member, id)]);
  const today = todayIn(org.timezone);
  const here = model.status !== "archived";
  const base = `/studio/${org.handle}`;
  const api = `${org.handle}/training`;
  const add = `${api}/models/${id}`;
  return (
    <>
      <PageHead title={model.name} note="Training and plan"><ButtonLink href={`${base}/models/${id}`} look="quiet">Their page</ButtonLink><ButtonLink href={`${base}/training/models`} look="quiet">All models</ButtonLink></PageHead>
      {!here && <p className="mb-5 text-soft">This model is archived, so nothing new can be added. What’s here is kept.</p>}
      <div className="grid gap-5">
        <Card title="Guides">
          {guides.length ? (
            <ul>
              {guides.map((guide) => (
                <li key={guide.id} className={row}>
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><Link href={`${base}/training/${guide.guide_id}/people`} className="font-semibold wrap-anywhere underline underline-offset-4">{guide.title}</Link><ReachBadge reach={guide} today={today} />{guide.state !== "published" && <span className="text-sm text-soft">Hidden from them now</span>}</span>
                  <span className="block text-soft">{readText(guide, org.timezone)}</span>
                  {guide.read > 0 && (
                    <Fold title="Who read what">
                      <ul className="grid gap-2">
                        {guide.read_lessons.map((lesson) => <li key={lesson.id} className="wrap-anywhere"><b className="font-semibold">{lesson.title}</b><span className="block text-soft">{lesson.done_at === null ? "Not read yet" : `${lesson.who}, ${whenText(lesson.done_at, org.timezone)}${lesson.best_of ? `. Best result ${lesson.best} of ${lesson.best_of}, ${lesson.tries} ${lesson.tries === 1 ? "try" : "tries"}` : ""}${lesson.changed ? ". Changed since they read it" : ""}`}</span></li>)}
                      </ul>
                    </Fold>
                  )}
                </li>
              ))}
            </ul>
          ) : <p className="text-soft">None yet. Open a guide in <Link href={`${base}/training`} className="underline underline-offset-4">Training</Link> to give it to them.</p>}
        </Card>
        <Card title="Goals">
          <p className="mb-4 text-soft">They see these, with the date.</p>
          <ul>
            {plan.goals.map((goal) => (
              <li key={goal.id} className={row}>
                <span className="flex flex-wrap items-center gap-x-3"><b className="font-semibold wrap-anywhere">{goal.title}</b>{goal.done_on ? <Badge tone="good">{`Reached ${shortDay(goal.done_on)}`}</Badge> : goal.by_on && <span className="text-soft">{`By ${shortDay(goal.by_on)}`}</span>}</span>
                {goal.detail && <span className="block whitespace-pre-line wrap-anywhere">{goal.detail}</span>}
                <div className="-ml-2 flex flex-wrap items-start gap-x-3">
                  <Press path={`${api}/goals/${goal.id}`} method="PUT" body={{ done: goal.done_on === null }} about={goal.title}>{goal.done_on ? "Not reached yet" : "Reached"}</Press>
                  <Press path={`${api}/goals/${goal.id}`} ask="Delete this goal?" about={goal.title}>Delete</Press>
                  <span className="pl-2"><Fold title="Change goal"><SaveForm path={`${api}/goals/${goal.id}`} method="PUT" button="Save"><GoalFields goal={goal} /></SaveForm></Fold></span>
                </div>
              </li>
            ))}
          </ul>
          {here && <Fold title="Add a goal"><SaveForm path={`${add}/goals`} button="Add goal"><GoalFields /></SaveForm></Fold>}
        </Card>
        <Card title="Levels">
          <div className="mb-4 flex flex-wrap items-center gap-x-3 text-soft">{plan.show_levels ? "They can see these." : "Only your team sees these."}{here && <Press path={add} method="PUT" body={{ show_levels: plan.show_levels === 0 }}>{plan.show_levels ? "Hide from them" : "Show to them"}</Press>}</div>
          {plan.levels.length > 0 && <Levels rows={plan.levels} remove={`${api}/levels`} />}
          {here && <Fold title="Set a level"><LevelForm path={`${add}/levels`} today={today} /></Fold>}
        </Card>
        <Card title="Feedback after work">
          <p className="mb-4 text-soft">Private until you share it. Then they see your words and the name of the job or casting.</p>
          <ul>
            {plan.feedback.map((one) => (
              <li key={one.id} className={row}>
                <span className="flex flex-wrap items-center gap-x-3"><b className="font-semibold wrap-anywhere">{one.about}</b><Badge tone={one.shared_at ? "good" : "plain"}>{one.shared_at ? "Shared" : "Private"}</Badge><span className="text-sm text-soft">{shortDay(todayIn(org.timezone, new Date(one.created_at)))}</span></span>
                {one.went_well && <p className="mt-1 whitespace-pre-line wrap-anywhere">{`Went well: ${one.went_well}`}</p>}
                {one.to_try && <p className="mt-1 whitespace-pre-line wrap-anywhere">{`To try: ${one.to_try}`}</p>}
                <div className="-ml-2 flex flex-wrap items-start gap-x-3">
                  <Press path={`${api}/feedback/${one.id}`} method="PUT" body={{ shared: one.shared_at === null }} about={one.about}>{one.shared_at ? "Stop sharing" : "Share with them"}</Press>
                  <Press path={`${api}/feedback/${one.id}`} ask="Delete this feedback?" about={one.about}>Delete</Press>
                  <span className="pl-2"><Fold title="Change words"><SaveForm path={`${api}/feedback/${one.id}`} method="PUT" button="Save"><FeedbackFields well={one.went_well} next={one.to_try} /></SaveForm></Fold></span>
                </div>
              </li>
            ))}
          </ul>
          {here && (work.length ? (
            <Fold title="Write feedback">
              <SaveForm path={`${add}/feedback`} button="Save feedback"><Pick label="About" name="work" options={work} className="col-span-full" /><FeedbackFields /><Tick name="shared">Share it with them now</Tick></SaveForm>
            </Fold>
          ) : <p className="text-soft">You can write some once they’ve been on a confirmed job or a casting.</p>)}
        </Card>
        <Card title="Notes">
          <ul>
            {plan.notes.map((note) => (
              <li key={note.id} className={row}>
                <span className="flex flex-wrap items-center gap-x-3"><b className="font-semibold wrap-anywhere">{note.who}</b><Badge tone={note.side === "model" || note.shared ? "good" : "plain"}>{note.side === "model" ? "From their account" : note.shared ? "They can see it" : "Private"}</Badge><span className="text-sm text-soft">{whenText(note.created_at, org.timezone)}</span></span>
                <p className="mt-1 whitespace-pre-line wrap-anywhere">{note.body}</p>
                {note.side === "agency" && <div className="-ml-2 flex flex-wrap"><Press path={`${api}/notes/${note.id}`} method="PUT" body={{ shared: note.shared === 0 }} about={note.body.slice(0, 40)}>{note.shared ? "Make private" : "Show to them"}</Press><Press path={`${api}/notes/${note.id}`} ask="Delete this note?" about={note.body.slice(0, 40)}>Delete</Press></div>}
              </li>
            ))}
          </ul>
          {here && <Fold title="Add a note"><SaveForm path={`${add}/notes`} button="Add note" className="grid gap-4"><Area label="Note" name="body" required rows={4} maxLength={4000} /><Tick name="shared">Let them see it</Tick></SaveForm></Fold>}
        </Card>
      </div>
    </>
  );
}
