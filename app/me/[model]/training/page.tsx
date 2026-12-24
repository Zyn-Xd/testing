import type { Metadata } from "next";
import Link from "next/link";
import { ReachBadge } from "@/components/studio/training/reach";
import { ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { pageModel } from "@/lib/platform/me/visit";
import { nextLesson, ownGuide, ownGuides } from "@/lib/platform/training/own";
import { ownPlan } from "@/lib/platform/training/plans";

export const metadata: Metadata = { title: "Training" };

export default async function Page({ params }: { params: Promise<{ model: string }> }) {
  const visit = await pageModel((await params).model);
  const [guides, plan] = await Promise.all([ownGuides(visit), ownPlan(visit)]);
  const first = guides.find((guide) => guide.finished_at === null && guide.lessons > guide.read);
  const next = first && nextLesson((await ownGuide(visit, first.guide_id)).lessons);
  const goal = plan.goals.find((one) => one.done_on === null);
  const base = `/me/${visit.model_id}/training`;
  return (
    <>
      <PageHead title="Training" note={`Things to read from ${visit.org}, at your own pace`}><ButtonLink href={`${base}/plan`} look="quiet">Plan and feedback</ButtonLink></PageHead>
      <div className="grid gap-5">
        <Card title="What to do next">
          {first && next ? (
            <>
              <p className="mb-4 wrap-anywhere"><b className="font-semibold">{next.title}</b><span className="block text-soft">{`${first.title}, ${first.read} of ${first.lessons} read${first.finish_by ? `, finish by ${shortDay(first.finish_by)}` : ""}`}</span></p>
              <ButtonLink href={`${base}/lessons/${next.id}`} look="red">{first.read ? "Carry on" : "Start"}</ButtonLink>
            </>
          ) : <p className="text-soft">{guides.length ? "You’ve read everything. Well done." : `Nothing to read yet. ${visit.org} will add guides here.`}</p>}
          {goal && <p className="mt-5 border-t border-line pt-4 wrap-anywhere">{"Your next goal: "}<Link href={`${base}/plan`} className="font-semibold underline underline-offset-4">{goal.title}</Link>{goal.by_on && <span className="text-soft">{`, by ${shortDay(goal.by_on)}`}</span>}</p>}
        </Card>
        {guides.length > 0 && (
          <Card title="Your guides">
            <ul>
              {guides.map((guide) => (
                <li key={guide.guide_id} className="border-t border-line py-4 first:border-0 first:pt-0 last:pb-0">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><Link href={`${base}/guides/${guide.guide_id}`} className="font-semibold wrap-anywhere underline underline-offset-4">{guide.title}</Link><ReachBadge reach={guide} today={visit.today} /></span>
                  {guide.summary && <span className="block text-soft wrap-anywhere">{guide.summary}</span>}
                  <span className="block text-sm text-soft">{`${guide.read} of ${guide.lessons} read${guide.finished_at === null && guide.finish_by ? `, finish by ${shortDay(guide.finish_by)}` : ""}`}</span>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
