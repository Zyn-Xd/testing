import Link from "next/link";
import { LessonPaper } from "@/components/me/training/lesson-paper";
import { Quiz } from "@/components/me/training/quiz";
import { ButtonLink, Card, Empty, PageHead } from "@/components/studio/ui";
import { orMissing } from "@/lib/platform/bookings/missing";
import { pageMember } from "@/lib/platform/session";
import { lessonContent } from "@/lib/platform/training/content";
import { getGuide, lessonsOf } from "@/lib/platform/training/guides";
import { asAsked } from "@/lib/platform/training/rules";

export const metadata = { title: "Guide preview" };
type Props = { params: Promise<{ org: string; guide: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** One lesson at a time, drawn with the same parts as the model's own page. Nothing that's ticked or answered here is kept. */
export default async function Page({ params, searchParams }: Props) {
  const { org: handle, guide: id } = await params;
  const { org } = await pageMember(handle);
  const guide = await orMissing(getGuide(org.id, id));
  const lessons = (await lessonsOf(org.id, id)).filter((lesson) => lesson.blocks > 0);
  const { lesson: asked } = await searchParams;
  const at = Math.max(0, lessons.findIndex((lesson) => lesson.id === asked));
  const lesson = lessons[at];
  const base = `/studio/${org.handle}/training/${id}`;
  const content = lesson && (await lessonContent(org.id, lesson.id));
  return (
    <div className="mx-auto max-w-[860px]">
      <PageHead title={guide.title} note="A preview, as a model sees it. Nothing you do here is kept."><ButtonLink href={base} look="quiet">Back to the guide</ButtonLink></PageHead>
      {lesson && content ? (
        <>
          <LessonPaper guide={guide.title} title={lesson.title} place={`Lesson ${at + 1} of ${lessons.length}`} blocks={content.blocks} pictures={`/api/studio/${org.handle}/training/blocks`}>
            {content.questions.length > 0 && <Quiz key={lesson.id} path={`${org.handle}/training/lessons/${lesson.id}/try`} questions={content.questions.map(asAsked)} />}
          </LessonPaper>
          <Card title="Lessons" className="mt-5">
            <ol className="grid gap-1">{lessons.map((one, i) => <li key={one.id}><Link href={`${base}/preview?lesson=${one.id}`} aria-current={i === at ? "page" : undefined} className="inline-flex min-h-11 items-center wrap-anywhere underline underline-offset-4 aria-[current]:font-semibold aria-[current]:no-underline">{`${i + 1}. ${one.title}`}</Link></li>)}</ol>
          </Card>
        </>
      ) : <Empty><p>There’s nothing to read yet. Add a lesson with something in it.</p></Empty>}
    </div>
  );
}
