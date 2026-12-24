import type { Metadata } from "next";
import { LessonPaper } from "@/components/me/training/lesson-paper";
import { Quiz } from "@/components/me/training/quiz";
import { ReadButton } from "@/components/me/training/read-button";
import { ButtonLink } from "@/components/studio/ui";
import { orMissing } from "@/lib/platform/bookings/missing";
import { pageModel } from "@/lib/platform/me/visit";
import { ownLesson } from "@/lib/platform/training/own";

export const metadata: Metadata = { title: "Lesson" };

export default async function Page({ params }: { params: Promise<{ model: string; lesson: string }> }) {
  const { model, lesson: id } = await params;
  const visit = await pageModel(model);
  const { guide, guide_id, title, changed_at, blocks, questions, lessons, ticks } = await orMissing(ownLesson(visit, id));
  const at = lessons.findIndex((lesson) => lesson.id === id);
  const mine = lessons[at];
  const [before, after] = [lessons[at - 1], lessons[at + 1]];
  const base = `/me/${visit.model_id}/training`;
  const api = `me/${visit.model_id}/training`;
  const whole = `${base}/guides/${guide_id}`;
  const on = after ? `${base}/lessons/${after.id}` : whole;
  const read = mine.done_at !== null && !mine.changed;
  return (
    <>
      <LessonPaper guide={guide} title={title} place={`Lesson ${at + 1} of ${lessons.length}`} blocks={blocks} pictures={`/api/studio/${api}/blocks`} keep={`${api}/blocks`} ticks={ticks}>
        {questions.length > 0 && (
          <>
            {mine.best_of ? <p className="mb-5 text-soft">{`Your best result so far is ${mine.best} of ${mine.best_of}.`}</p> : <p className="mb-5 text-soft">This isn’t a test. Answer as often as you like, and we’ll explain each one.</p>}
            <Quiz key={changed_at} path={`${api}/lessons/${id}/answers`} questions={questions} changedAt={changed_at} />
          </>
        )}
      </LessonPaper>
      <div className="mt-6 grid gap-4 print:hidden">
        {mine.changed === 1 && <p>{questions.length ? "This lesson changed since you read it. Answer the questions again when you’ve had a look." : "This lesson changed since you read it."}</p>}
        {!read && !questions.length && <ReadButton path={`${api}/lessons/${id}/read`} changedAt={changed_at} then={on}>{mine.changed ? "I’ve read the new version" : "I’ve read this"}</ReadButton>}
        <nav aria-label="Lessons" className="flex flex-wrap gap-2">
          {before && <ButtonLink href={`${base}/lessons/${before.id}`} look="quiet">Previous lesson</ButtonLink>}
          <ButtonLink href={whole} look="quiet">The whole guide</ButtonLink>
          {after && <ButtonLink href={on} look={read ? "red" : "quiet"}>Next lesson</ButtonLink>}
        </nav>
      </div>
    </>
  );
}
