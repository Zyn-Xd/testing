import Link from "next/link";
import { ModelBadges, photoSrc } from "@/components/studio/models/badges";
import { RosterFilters } from "@/components/studio/models/filters";
import { Searches } from "@/components/studio/models/searches";
import { Several } from "@/components/studio/models/several";
import { Badge, ButtonLink, Empty, PageHead, Problem, tab } from "@/components/studio/ui";
import { sizeText } from "@/lib/format";
import { branchChoices, listBranches } from "@/lib/platform/branches";
import { findModels, labelsInUse } from "@/lib/platform/models/find";
import { type Filters, readFilters, statusFilters } from "@/lib/platform/models/read";
import { listSearches, searchOf } from "@/lib/platform/models/searches";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { Refuse } from "@/lib/server/http";

export const metadata = { title: "Models" };

const statusNames = { current: "Current", active: "Active", paused: "Paused", archived: "Archived" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org);
  const { handle, id: orgId } = member.org;
  const base = `/studio/${handle}/models`;
  const asked = new URLSearchParams(Object.entries(await searchParams).flatMap(([key, value]) => (typeof value === "string" && value ? [[key, value]] : [])));

  let filters: Filters | null = null;
  let problem = "";
  try {
    filters = readFilters(asked);
  } catch (error) {
    if (!(error instanceof Refuse)) throw error;
    problem = error.message;
  }
  const [labels, searches, branches, { models, total, pages }] = await Promise.all([labelsInUse(orgId), listSearches(orgId), listBranches(orgId), filters ? findModels(member, filters) : { models: [], total: 0, pages: 1 }]);
  const canWrite = can(member.role, "write");
  const several = canWrite && asked.get("several") === "1";
  const page = filters?.page ?? 1;
  const linkTo = (change: Record<string, string>) => `${base}?${new URLSearchParams({ ...Object.fromEntries(asked), ...change })}`;
  const filtered = [...asked.keys()].some((key) => key !== "page" && key !== "several" && key !== "sort" && !(key === "status" && asked.get(key) === "current"));

  return (
    <>
      <PageHead title="Models" note={problem ? undefined : `${total} ${total === 1 ? "model" : "models"}${filtered ? " found" : ""}`}>
        {canWrite && <ButtonLink href={`${base}/applications`} look="quiet">Applications</ButtonLink>}
        <ButtonLink href={`${base}/compare`} look="quiet">Compare</ButtonLink>
        {canWrite && total > 0 && <ButtonLink href={linkTo({ several: several ? "" : "1" })} look="quiet">{several ? "Back to photos" : "Change several"}</ButtonLink>}
        {canWrite && <ButtonLink href={`${base}/import`} look="quiet">Import</ButtonLink>}
        {canWrite && <ButtonLink href={`${base}/new`} look="red">Add a model</ButtonLink>}
      </PageHead>
      {/* The key gives the form fresh values when the address changes. */}
      <RosterFilters key={asked.toString()} action={base} filters={filters} branches={branchChoices(branches)} {...labels} />
      <Searches handle={handle} searches={searches} now={problem ? "" : searchOf(asked)} canWrite={canWrite} />
      <nav aria-label="Status" className="mb-6 flex flex-wrap gap-2">
        {statusFilters.map((status) => <Link key={status} href={linkTo({ status, page: "1" })} aria-current={filters?.status === status ? "true" : undefined} className={tab}>{statusNames[status]}</Link>)}
        {filtered && <Link href={base} className="inline-flex min-h-11 items-center px-2 font-semibold underline underline-offset-4">Clear search</Link>}
      </nav>

      {problem ? <Problem>{problem}</Problem> : models.length === 0 ? (
        <Empty><p>{filtered || page > 1 ? "No models match. Try fewer filters." : canWrite ? "No models yet. Add your first one to start your roster." : "No models yet. Someone who can change records needs to add them."}</p></Empty>
      ) : several ? (
        <Several handle={handle} models={models} tags={labels.tags} branches={branches} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {models.map((model) => (
            <li key={model.id}>
              <Link href={`${base}/${model.id}`} className="face-link block h-full rounded-[28px] bg-card p-3 transition-shadow hover:inset-ring-2 hover:inset-ring-ink">
                <span className="block overflow-hidden rounded-[20px]">{model.coverId ? <img src={photoSrc(handle, model.id, model.coverId)} alt="" loading="lazy" className="aspect-4/5 w-full rounded-[20px] bg-line object-cover object-[50%_20%]" /> : <span className="grid aspect-4/5 place-items-center rounded-[20px] bg-line text-soft">No photo yet</span>}</span>
                <span className="grid gap-2 p-3">
                  <b className="text-xl wrap-anywhere">{model.name}</b>
                  <ModelBadges status={model.status} minor={model.minor} />
                  <span className="text-soft">{[model.height && sizeText(model.height, "cm", "en"), model.city].filter(Boolean).join(", ")}</span>
                  {model.travel && <span className="font-semibold">Travelling: {model.travel}</span>}
                  {model.tags.length > 0 && <span className="flex flex-wrap gap-1.5">{model.tags.slice(0, 4).map((tag) => <span key={tag} className="rounded-full border-2 border-line px-2.5 text-[15px]">{tag}</span>)}{model.tags.length > 4 && <Badge>+{model.tags.length - 4}</Badge>}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {canWrite && total > 0 && (
        <p className="mt-6 flex flex-wrap gap-x-6">
          {filtered && <a href={`/api/studio/${handle}/models/export?${searchOf(asked)}`} download className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Export these {total} as a spreadsheet</a>}
          <a href={`/api/studio/${handle}/models/export`} download className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">Export all as a spreadsheet</a>
        </p>
      )}
      {pages > 1 && (
        <nav aria-label="Pages" className="mt-8 flex items-center gap-4">
          {page > 1 && <ButtonLink href={linkTo({ page: String(Math.min(page - 1, pages)) })} look="quiet">Previous</ButtonLink>}
          <span>Page {page} of {pages}</span>
          {page < pages && <ButtonLink href={linkTo({ page: String(page + 1) })} look="quiet">Next</ButtonLink>}
        </nav>
      )}
    </>
  );
}
