import type { Metadata } from "next";
import Link from "next/link";
import { Badge, ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { orMissing } from "@/lib/platform/bookings/missing";
import { pageModel } from "@/lib/platform/me/visit";
import { nextLesson, ownGuide } from "@/lib/platform/training/own";
import { reachOf } from "@/lib/platform/training/rules";

export const metadata: Metadata = { title: "Guide" };

export default async function Page({ params }: { params: Promise<{ model: string; guide: string }> }) {
  const { model, guide: id } = await params;
  const visit = await pageModel(model);
  const { guide, lessons } = await orMissing(ownGuide(visit, id));
  const next = nextLesson(lessons);
  const state = reachOf(guide, visit.today);
  const base = `/me/${visit.model_id}/training`;
  return (
    <>
      <PageHead title={guide.title} note={guide.summary || undefined}><ButtonLink href={base} look="quiet">All training</ButtonLink></PageHead>
      <Card title="Lessons">
        {state === "finished" && <p className="mb-4">You’ve finished this guide. You can read it again whenever you like.</p>}
        {state === "changed" && <p className="mb-4">You finished this guide, and something in it changed since. The new parts are marked.</p>}
        {state === "late" && <p className="mb-4">{`${visit.org} hoped you’d finish by ${shortDay(guide.finish_by!)}. Read it when you can, or tell them if you need more time.`}</p>}
        {guide.finished_at === null && state !== "late" && guide.finish_by && <p className="mb-4">{`Finish by ${shortDay(guide.finish_by)}.`}</p>}
        <ol>
          {lessons.map((lesson, i) => (
            <li key={lesson.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line py-3 first:border-0 first:pt-0">
              <Link href={`${base}/lessons/${lesson.id}`} className="inline-flex min-h-11 items-center font-semibold wrap-anywhere underline underline-offset-4">{`${i + 1}. ${lesson.title}`}</Link>
              {lesson.done_at !== null && <Badge tone={lesson.changed ? "warn" : "good"}>{lesson.changed ? "Changed since you read it" : "Read"}</Badge>}
              {lesson.best_of ? <span className="text-soft">{`Best result ${lesson.best} of ${lesson.best_of}`}</span> : lesson.questions > 0 && <span className="text-soft">{`${lesson.questions} ${lesson.questions === 1 ? "question" : "questions"}`}</span>}
            </li>
          ))}
        </ol>
        {next && <p className="mt-5"><ButtonLink href={`${base}/lessons/${next.id}`} look="red">{next.changed ? "Read what changed" : guide.read ? "Carry on" : "Start"}</ButtonLink></p>}
      </Card>
    </>
  );
}
