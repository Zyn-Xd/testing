import { notFound } from "next/navigation";
import { Blocks } from "@/components/me/training/blocks";
import { Arrange } from "@/components/studio/training/arrange";
import { AddBlock, EditBlock } from "@/components/studio/training/block-forms";
import { QuestionForm } from "@/components/studio/training/question-form";
import { Fold, Press, SaveForm } from "@/components/studio/save-form";
import { Badge, ButtonLink, Card, Input, PageHead } from "@/components/studio/ui";
import { orMissing } from "@/lib/platform/bookings/missing";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { lessonContent } from "@/lib/platform/training/content";
import { getLesson } from "@/lib/platform/training/guides";
import { kindNames } from "@/lib/platform/training/rules";

export const metadata = { title: "Lesson" };

export default async function Page({ params }: { params: Promise<{ org: string; guide: string; lesson: string }> }) {
  const { org: handle, guide, lesson: id } = await params;
  const { org, role } = await pageMember(handle);
  const canWrite = can(role, "write");
  const lesson = await orMissing(getLesson(org.id, id));
  if (lesson.guide_id !== guide) notFound();
  const { blocks, questions } = await lessonContent(org.id, id);
  const base = `/studio/${org.handle}/training/${guide}`;
  const api = `${org.handle}/training`;
  return (
    <>
      <PageHead title={lesson.title} note={`Part of ${lesson.guide}`}><ButtonLink href={`${base}/preview?lesson=${id}`} look="quiet">Preview</ButtonLink><ButtonLink href={base} look="quiet">The guide</ButtonLink></PageHead>
      {lesson.state === "published" && canWrite && <p className="mb-5 text-soft">This guide is published. Changes show at once, and anyone who read this lesson is told it changed since.</p>}
      <div className="grid gap-5">
        <Card title="What it says">
          {blocks.length ? (
            <Arrange path={`${api}/lessons/${id}/blocks`} what="block" canWrite={canWrite} items={blocks.map((block, i) => ({
              id: block.id, name: `${kindNames[block.kind]}: ${block.body.slice(0, 40)}`,
              node: (
                <>
                  <Blocks blocks={[block]} pictures={`/api/studio/${api}/blocks`} />
                  {canWrite && (
                    <div className="mt-1 flex flex-wrap items-start gap-x-4">
                      <Fold title={`Change ${kindNames[block.kind].toLowerCase()}`}><EditBlock path={`${api}/blocks/${block.id}`} block={block} /></Fold>
                      <Press path={`${api}/blocks/${block.id}`} ask="Take this out of the lesson?" about={`block ${i + 1}`}>Take out</Press>
                    </div>
                  )}
                </>
              ),
            }))} />
          ) : <p className="text-soft">Nothing yet.{canWrite && " Add words, a list or a picture below."}</p>}
          {canWrite && <div className="mt-6 border-t border-line pt-5"><h3 className="mb-3 text-xl">Add to this lesson</h3><AddBlock path={`${api}/lessons/${id}/blocks`} /></div>}
        </Card>
        <Card title="Questions at the end">
          {questions.length ? (
            <Arrange path={`${api}/lessons/${id}/questions`} what="question" canWrite={canWrite} items={questions.map((question, i) => ({
              id: question.id, name: question.ask.slice(0, 40),
              node: (
                <>
                  <p className="font-semibold wrap-anywhere">{`${i + 1}. ${question.ask}`}</p>
                  <ul className="mt-1 grid gap-1">{question.answers.map((answer) => <li key={answer.id} className="wrap-anywhere">{answer.body}{answer.is_right === 1 && <span className="ml-2"><Badge tone="good">Right</Badge></span>}{answer.why && <span className="block text-soft">{answer.why}</span>}</li>)}</ul>
                  <p className="mt-1 text-soft wrap-anywhere">{question.why}</p>
                  {canWrite && (
                    <div className="mt-1 flex flex-wrap items-start gap-x-4">
                      <Fold title="Change question"><QuestionForm path={`${api}/questions/${question.id}`} question={question} /></Fold>
                      <Press path={`${api}/questions/${question.id}`} ask="Delete this question?" about={`question ${i + 1}`}>Delete</Press>
                    </div>
                  )}
                </>
              ),
            }))} />
          ) : <p className="text-soft">None. A lesson is fine without: the model says they’ve read it.</p>}
          {canWrite && <div className="mt-5"><Fold title="Add a question"><QuestionForm path={`${api}/lessons/${id}/questions`} /></Fold></div>}
        </Card>
        {canWrite && (
          <Card title="This lesson">
            <SaveForm path={`${api}/lessons/${id}`} method="PUT" button="Save title" className="grid gap-4"><Input label="Title" name="title" required maxLength={120} defaultValue={lesson.title} /></SaveForm>
            <p className="mt-4"><Press path={`${api}/lessons/${id}`} ask={`Delete ${lesson.title}? Everything in it goes too, and so does who read it.`} then={base}>Delete lesson</Press></p>
          </Card>
        )}
      </div>
    </>
  );
}
