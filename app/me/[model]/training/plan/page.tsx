import type { Metadata } from "next";
import { Levels } from "@/components/me/training/levels";
import { Press, SaveForm } from "@/components/studio/save-form";
import { Area, Badge, ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { shortDay, todayIn } from "@/lib/platform/bookings/days";
import { pageModel } from "@/lib/platform/me/visit";
import { whenText } from "@/lib/platform/team/time";
import { ownPlan } from "@/lib/platform/training/plans";

export const metadata: Metadata = { title: "Plan and feedback" };
const row = "border-t border-line py-4 first:border-0 first:pt-0";

export default async function Page({ params }: { params: Promise<{ model: string }> }) {
  const visit = await pageModel((await params).model);
  const { goals, notes, levels, feedback } = await ownPlan(visit);
  const { org, timezone } = visit;
  return (
    <>
      <PageHead title="Plan and feedback" note={`What you and ${org} are working on`}><ButtonLink href={`/me/${visit.model_id}/training`} look="quiet">All training</ButtonLink></PageHead>
      <div className="grid gap-5">
        <Card title="Goals">
          {goals.length ? (
            <ul>
              {goals.map((goal) => (
                <li key={goal.id} className={row}>
                  <span className="flex flex-wrap items-center gap-x-3"><b className="font-semibold wrap-anywhere">{goal.title}</b>{goal.done_on ? <Badge tone="good">{`Reached ${shortDay(goal.done_on)}`}</Badge> : goal.by_on && <span className="text-soft">{`By ${shortDay(goal.by_on)}`}</span>}</span>
                  {goal.detail && <span className="block whitespace-pre-line wrap-anywhere">{goal.detail}</span>}
                </li>
              ))}
            </ul>
          ) : <p className="text-soft">{`No goals yet. If there’s something you’d like to get better at, write it in a note below and ${org} will see it.`}</p>}
        </Card>
        <div id="feedback" className="scroll-mt-4">
          <Card title="Feedback after work">
            {feedback.length ? (
              <ul>
                {feedback.map((one) => (
                  <li key={one.id} className={row}>
                    <span className="flex flex-wrap items-baseline gap-x-3"><b className="font-semibold wrap-anywhere">{one.about}</b><span className="text-sm text-soft">{shortDay(todayIn(timezone, new Date(one.created_at)))}</span></span>
                    {one.went_well && <p className="mt-2 whitespace-pre-line wrap-anywhere"><b className="block font-semibold">What went well</b>{one.went_well}</p>}
                    {one.to_try && <p className="mt-2 whitespace-pre-line wrap-anywhere"><b className="block font-semibold">To try next time</b>{one.to_try}</p>}
                  </li>
                ))}
              </ul>
            ) : <p className="text-soft">{`Nothing yet. When ${org} shares feedback about a job or casting, it’s here.`}</p>}
          </Card>
        </div>
        {levels.length > 0 && <Card title="Levels"><p className="mb-4 text-soft">{`How ${org} sees it today. It’s there to plan what to practise, not to compare you with anyone.`}</p><Levels rows={levels} /></Card>}
        <Card title="Notes">
          <ul>
            {notes.map((note) => (
              <li key={note.id} className={row}>
                <span className="flex flex-wrap items-baseline gap-x-3"><b className="font-semibold wrap-anywhere">{note.side === "agency" ? `${note.who}, ${org}` : note.who}</b><span className="text-sm text-soft">{whenText(note.created_at, timezone)}</span></span>
                <p className="mt-1 whitespace-pre-line wrap-anywhere">{note.body}</p>
                {note.side === "model" && note.user_id === visit.user.id && <span className="-ml-2 inline-block"><Press path={`me/${visit.model_id}/training/notes/${note.id}`} ask="Delete this note?" about={note.body.slice(0, 40)}>Delete</Press></span>}
              </li>
            ))}
          </ul>
          <div className={notes.length ? "border-t border-line pt-5" : ""}>
            <SaveForm path={`me/${visit.model_id}/training/notes`} button="Add note" className="grid gap-4"><Area label="Your own note" name="body" required rows={4} maxLength={4000} /><p className="text-soft">{`How something went, or what you’d like to work on. ${org} and everyone with an account for ${visit.name} can read it.`}</p></SaveForm>
          </div>
        </Card>
      </div>
    </>
  );
}
