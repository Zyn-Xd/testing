import Link from "next/link";
import { Pages, toPage } from "@/components/studio/pages";
import { Badge, Button, ButtonLink, Card, Empty, Input, PageHead } from "@/components/studio/ui";
import { todayIn } from "@/lib/platform/bookings/days";
import { pageMember } from "@/lib/platform/session";
import { modelRows } from "@/lib/platform/training/given";

export const metadata = { title: "Models’ training" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const { org } = await pageMember((await params).org, "write");
  const query = await searchParams;
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const page = Math.min(1000, Math.max(1, Math.floor(Number(query.page)) || 1));
  const { rows, more } = await modelRows(org.id, todayIn(org.timezone), search, page);
  const base = `/studio/${org.handle}/training`;
  return (
    <>
      <PageHead title="Models’ training" note="What each model has read, and their plan"><ButtonLink href={`/api/studio/${org.handle}/training/export`} download look="quiet">Spreadsheet</ButtonLink><ButtonLink href={base} look="quiet">Guides</ButtonLink></PageHead>
      <form className="mb-5 flex flex-wrap items-end gap-3"><Input label="Search by name" name="q" type="search" defaultValue={search} maxLength={100} /><Button type="submit" look="quiet">Search</Button></form>
      {rows.length ? (
        <Card>
          <ul>
            {rows.map(({ id, name, given, finished, late }) => (
              <li key={id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-3 first:border-0 first:pt-0 last:pb-0">
                <Link href={`${base}/models/${id}`} className="min-w-0 flex-1 basis-[180px] font-semibold wrap-anywhere underline underline-offset-4">{name}</Link>
                <span className="text-soft">{given ? `${finished} of ${given} ${given === 1 ? "guide" : "guides"} finished` : "No guides yet"}</span>
                {late > 0 && <Badge tone="warn">{`${late} past the day`}</Badge>}
              </li>
            ))}
          </ul>
        </Card>
      ) : <Empty><p>{search ? "Nobody matches that." : "No models yet."}</p></Empty>}
      <Pages page={page} more={more} to={toPage(`${base}/models`, { q: search })} />
    </>
  );
}
