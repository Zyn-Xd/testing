import Link from "next/link";
import { Badge, ButtonLink, Card, Empty, PageHead, tab } from "@/components/studio/ui";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { listGuides } from "@/lib/platform/training/guides";
import { type State, stateNames, states } from "@/lib/platform/training/rules";

export const metadata = { title: "Training" };
const nothing: Record<State, string> = { draft: "No drafts.", published: "Nothing published yet. Models see a guide once you publish it and give it to them.", archived: "Nothing archived." };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const { org, role } = await pageMember((await params).org);
  const { state: asked } = await searchParams;
  const canWrite = can(role, "write");
  const all = await listGuides(org.id, states.find((one) => one === asked) ?? "published");
  // Someone starting out only has drafts, so those come first until something is published.
  const state = states.find((one) => one === asked) ?? (all.counts.published || !all.counts.draft ? "published" : "draft");
  const { rows, counts } = state === asked || state === "published" ? all : await listGuides(org.id, state);
  const base = `/studio/${org.handle}/training`;
  return (
    <>
      <PageHead title="Training" note="Guides your models read in their own account, and a plan for each of them">
        {canWrite && <ButtonLink href={`${base}/new`} look="red">New guide</ButtonLink>}
        {canWrite && <ButtonLink href={`${base}/models`} look="quiet">Models</ButtonLink>}
      </PageHead>
      <nav aria-label="Which guides" className="mb-4 flex flex-wrap gap-1">
        {(["published", "draft", "archived"] as const).map((one) => <Link key={one} href={`${base}?state=${one}`} aria-current={one === state ? "page" : undefined} className={tab}>{`${stateNames[one]} (${counts[one]})`}</Link>)}
      </nav>
      {rows.length ? (
        <Card>
          <ul>
            {rows.map((guide) => (
              <li key={guide.id} className="border-t border-line py-4 first:border-0 first:pt-0 last:pb-0">
                <span className="flex flex-wrap items-center gap-x-3"><Link href={`${base}/${guide.id}`} className="font-semibold wrap-anywhere underline underline-offset-4">{guide.title}</Link>{guide.every_new === 1 && <Badge>Every new model</Badge>}</span>
                {guide.summary && <span className="block wrap-anywhere text-soft">{guide.summary}</span>}
                <span className="block text-sm text-soft">{`${guide.lessons} ${guide.lessons === 1 ? "lesson" : "lessons"}${guide.given ? `, finished by ${guide.finished} of ${guide.given}` : state === "published" ? ", not given to anyone yet" : ""}`}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : <Empty><p>{nothing[state]}{canWrite && state !== "archived" && <> <Link href={`${base}/new`} className="underline underline-offset-4">Start a guide</Link>, or begin with one that’s written already.</>}</p></Empty>}
    </>
  );
}
