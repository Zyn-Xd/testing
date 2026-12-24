import Link from "next/link";
import { GiveForm } from "@/components/studio/training/give-form";
import { ReachBadge, readText } from "@/components/studio/training/reach";
import { Pages, toPage } from "@/components/studio/pages";
import { Fold, Press, SaveForm } from "@/components/studio/save-form";
import { ButtonLink, Card, Empty, Input, PageHead } from "@/components/studio/ui";
import { shortDay, todayIn } from "@/lib/platform/bookings/days";
import { orMissing } from "@/lib/platform/bookings/missing";
import { pageMember } from "@/lib/platform/session";
import { givenRows, giveGroups, without } from "@/lib/platform/training/given";
import { getGuide } from "@/lib/platform/training/guides";

export const metadata = { title: "Who has this guide" };
type Props = { params: Promise<{ org: string; guide: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const { org: handle, guide: id } = await params;
  const { org } = await pageMember(handle, "write");
  const page = Math.min(1000, Math.max(1, Math.floor(Number((await searchParams).page)) || 1));
  const guide = await orMissing(getGuide(org.id, id));
  const [{ rows, more }, groups, others] = await Promise.all([givenRows(org.id, id, page), giveGroups(org.id), without(org.id, id)]);
  const today = todayIn(org.timezone);
  const base = `/studio/${org.handle}/training`;
  const api = `${org.handle}/training`;
  return (
    <>
      <PageHead title="Who has it" note={guide.title}>
        {rows.length > 0 && <ButtonLink href={`/api/studio/${api}/export?guide=${id}`} download look="quiet">Spreadsheet</ButtonLink>}
        <ButtonLink href={`${base}/${id}`} look="quiet">The guide</ButtonLink>
      </PageHead>
      <div className="grid gap-5">
        {guide.state === "published" ? (
          <Card title="Give it to models">
            <p className="mb-4 text-soft">They read it in their own account. Someone without one gets to see it once you’ve invited them. Nothing goes out by email.</p>
            <GiveForm path={`${api}/guides/${id}/given`} models={others} groups={groups} today={today} />
          </Card>
        ) : <p className="text-soft">Publish the guide to give it to someone. Nobody can read it now.</p>}
        {rows.length ? (
          <Card title="Progress">
            <ul>
              {rows.map((row) => (
                <li key={row.id} className="border-t border-line py-4 first:border-0 first:pt-0 last:pb-0">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1"><Link href={`${base}/models/${row.model_id}`} className="font-semibold wrap-anywhere underline underline-offset-4">{row.name}</Link><ReachBadge reach={row} today={today} />{row.accounts === 0 && <span className="text-sm text-soft">No account yet</span>}</span>
                  <span className="block text-soft">{`${readText(row, org.timezone)}${row.best_of ? `, ${row.best} of ${row.best_of} questions right` : ""}`}</span>
                  <div className="-ml-2 flex flex-wrap items-start gap-x-3">
                    {row.finished_at === null && row.accounts > 0 && guide.state === "published" && <Press path={`${api}/given/${row.id}/remind`} method="POST" about={row.name}>Remind</Press>}
                    <Press path={`${api}/given/${row.id}`} ask={`Take this guide back from ${row.name}? What they’ve read and answered goes too.`} about={row.name}>Take back</Press>
                    {row.finished_at === null && <span className="pl-2"><Fold title="Change the day"><SaveForm path={`${api}/given/${row.id}`} method="PUT" button="Save" className="grid gap-3"><Input label="Finish by (optional)" name="finish_by" type="date" min={today} defaultValue={row.finish_by ?? ""} /></SaveForm></Fold></span>}
                  </div>
                  {row.reminded_at !== null && row.finished_at === null && <span className="text-sm text-soft">{`Reminded ${shortDay(todayIn(org.timezone, new Date(row.reminded_at)))}`}</span>}
                </li>
              ))}
            </ul>
          </Card>
        ) : <Empty><p>Nobody has this guide yet.</p></Empty>}
      </div>
      <Pages page={page} more={more} to={toPage(`${base}/${id}/people`)} />
    </>
  );
}
