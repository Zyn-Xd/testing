import Link from "next/link";
import { Arrange } from "@/components/studio/training/arrange";
import { Fold, Press, SaveForm } from "@/components/studio/save-form";
import { Badge, ButtonLink, Card, Input, PageHead } from "@/components/studio/ui";
import { orMissing } from "@/lib/platform/bookings/missing";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { getGuide, lessonsOf } from "@/lib/platform/training/guides";
import { stateNames } from "@/lib/platform/training/rules";

export const metadata = { title: "Guide" };
const words = { draft: "Only your team can see it.", published: "Models you give it to can read it. What you change here shows at once.", archived: "Nobody can read it, and it can’t be given to anyone. What people read is kept." };

export default async function Page({ params }: { params: Promise<{ org: string; guide: string }> }) {
  const { org: handle, guide: id } = await params;
  const { org, role } = await pageMember(handle);
  const canWrite = can(role, "write");
  const guide = await orMissing(getGuide(org.id, id));
  const lessons = await lessonsOf(org.id, id);
  const base = `/studio/${org.handle}/training`;
  const path = `${org.handle}/training/guides/${id}`;
  const state = (to: string, name: string, ask?: string) => <Press path={`${path}/state`} method="PUT" body={{ state: to }} ask={ask}>{name}</Press>;
  return (
    <>
      <PageHead title={guide.title} note={guide.summary || undefined}>
        {canWrite && guide.state !== "draft" && <ButtonLink href={`${base}/${id}/people`} look={guide.state === "published" ? "red" : "quiet"}>Who has it</ButtonLink>}
        <ButtonLink href={`${base}/${id}/preview`} look="quiet">Preview</ButtonLink>
        <ButtonLink href={base} look="quiet">Training</ButtonLink>
      </PageHead>
      <div className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-1">
        <Badge tone={guide.state === "published" ? "good" : "plain"}>{stateNames[guide.state]}</Badge><span className="text-soft">{words[guide.state]}</span>
        {canWrite && (
          <span className="flex flex-wrap">
            {guide.state !== "published" && state("published", "Publish")}
            {guide.state !== "draft" && state("draft", "Back to draft", guide.state === "published" ? "Take it back to draft? Models can’t read it until you publish it again. How far they got is kept." : undefined)}
            {guide.state !== "archived" && state("archived", "Archive", guide.state === "published" ? "Archive this guide? Models can’t read it any more. How far they got is kept." : undefined)}
            <Press path={`${path}/copy`} method="POST" then={`${base}/:id`}>Duplicate</Press>
            {guide.state !== "published" && <Press path={path} ask={`Delete ${guide.title}? It can’t be brought back.`} then={base}>Delete</Press>}
          </span>
        )}
      </div>
      <div className="grid gap-5">
        <Card title="Lessons">
          {lessons.length ? (
            <Arrange path={`${path}/lessons`} what="lesson" canWrite={canWrite} items={lessons.map((lesson, i) => ({
              id: lesson.id, name: lesson.title,
              node: (
                <>
                  <Link href={`${base}/${id}/lessons/${lesson.id}`} className="font-semibold wrap-anywhere underline underline-offset-4">{`${i + 1}. ${lesson.title}`}</Link>
                  <span className="block text-soft">{lesson.blocks ? `${lesson.blocks} ${lesson.blocks === 1 ? "block" : "blocks"}${lesson.questions ? `, ${lesson.questions} ${lesson.questions === 1 ? "question" : "questions"}` : ""}` : "Nothing in it yet, so models don’t see it"}</span>
                </>
              ),
            }))} />
          ) : <p className="text-soft">No lessons yet. A guide needs at least one.</p>}
          {canWrite && <div className="mt-5 border-t border-line pt-5"><SaveForm path={`${path}/lessons`} button="Add lesson" className="grid gap-4" then={`${base}/${id}/lessons/:id`}><Input label="Title of a new lesson" name="title" required maxLength={120} /></SaveForm></div>}
        </Card>
        {canWrite && (
          <Card title="About this guide">
            <Fold title="Change the title, or give it to every new model">
              <SaveForm path={path} method="PUT" button="Save">
                <Input label="Title" name="title" required maxLength={120} defaultValue={guide.title} />
                <Input label="What it’s about (optional)" name="summary" maxLength={400} defaultValue={guide.summary} />
                <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" name="every_new" defaultChecked={guide.every_new === 1} className="size-5 flex-none accent-ink" />Give it to every model added from now on</label>
                <Input label="Days they have to finish it (optional)" name="every_days" type="number" min={1} max={365} defaultValue={guide.every_days ?? ""} />
                <p className="text-soft sm:col-span-2">This only works while the guide is published. To give it to models you have already, use “Who has it”.</p>
              </SaveForm>
            </Fold>
          </Card>
        )}
      </div>
    </>
  );
}
