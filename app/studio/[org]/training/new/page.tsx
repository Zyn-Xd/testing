import { Press, SaveForm } from "@/components/studio/save-form";
import { ButtonLink, Card, Input, PageHead } from "@/components/studio/ui";
import { pageMember } from "@/lib/platform/session";
import { starterList } from "@/lib/platform/training/starters";

export const metadata = { title: "New guide" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "write");
  const base = `/studio/${org.handle}/training`;
  return (
    <>
      <PageHead title="New guide" note="It stays a draft until you publish it."><ButtonLink href={base} look="quiet">Training</ButtonLink></PageHead>
      <div className="grid gap-5">
        <Card title="Write your own">
          <SaveForm path={`${org.handle}/training/guides`} button="Start" className="grid gap-4 sm:grid-cols-2" then={`${base}/:id`}>
            <Input label="Title" name="title" required maxLength={120} />
            <Input label="What it’s about (optional)" name="summary" maxLength={400} />
          </SaveForm>
        </Card>
        <Card title="Or start from one of these">
          <p className="mb-4 text-soft">Written for any agency, and suitable for under-18s. Read it through and change what’s different at yours before you publish it.</p>
          <ul>
            {starterList.map(({ key, title, summary, lessons }) => (
              <li key={key} className="flex flex-wrap items-center justify-between gap-x-5 border-t border-line py-3 first:border-0 first:pt-0">
                <span className="min-w-0 flex-1 basis-[240px]"><b className="font-semibold">{title}</b><span className="block text-soft">{`${summary} ${lessons} lessons.`}</span></span>
                <Press path={`${org.handle}/training/guides`} method="POST" body={{ starter: key }} about={title} then={`${base}/:id`}>Add as a draft</Press>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
