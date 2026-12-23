import Link from "next/link";
import { Card, Empty, Table, tab } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { pageMember } from "@/lib/platform/session";
import { findDraft } from "@/lib/platform/site/data";
import { visitsOf } from "@/lib/platform/site/visits";

export const metadata = { title: "Website visits" };

const lengths = [7, 30, 90];
type Props = { params: Promise<{ org: string }>; searchParams: Promise<{ days?: string | string[] }> };

export default async function Page({ params, searchParams }: Props) {
  const { org } = await pageMember((await params).org, "manage");
  const asked = Number((await searchParams).days);
  const length = lengths.find((days) => days === asked) ?? 30;
  const [visits, draft] = await Promise.all([visitsOf(org, length), findDraft(org.id)]);
  const most = Math.max(...visits.days.map((d) => d.views), 1);
  const names = new Map(draft?.pages.map((p) => [p.slug, p.name.en]));
  const nameOf = (slug: string, model: string | null) => model ?? names.get(slug) ?? (slug === "news" ? "News" : slug.startsWith("news/") ? `News: ${slug.slice(5)}` : slug === "castings" ? "Castings" : slug === "apply" ? "The application form" : "A page you’ve taken down");
  return (
    <div className="grid gap-5">
      <nav aria-label="How many days" className="flex flex-wrap gap-2">{lengths.map((days) => <Link key={days} href={`/studio/${org.handle}/site/visits?days=${days}`} aria-current={days === length ? "page" : undefined} className={tab}>{`Last ${days} days`}</Link>)}</nav>
      {visits.total + visits.before === 0 ? <Empty><p>No visits counted yet. They show here once your website is published and people open it.</p></Empty> : (
        <>
          <Card title={`${visits.total.toLocaleString("en-GB")} ${visits.total === 1 ? "page" : "pages"} opened`}>
            <p className="text-soft">{visits.before.toLocaleString("en-GB")} in the {length} days before.</p>
            <div role="img" aria-label={`Pages opened each day. The busiest day had ${most}.`} className="mt-5 flex h-40 items-end gap-0.5 border-b border-line">
              {visits.days.map(({ day, views }) => <span key={day} title={`${shortDay(day)}: ${views}`} className="min-w-0 flex-1 rounded-t-[3px] bg-ink" style={{ height: `${(views / most) * 100}%` }} />)}
            </div>
            <p className="mt-2 flex max-w-none justify-between text-sm text-soft"><span>{shortDay(visits.days[0].day)}</span><span>Today</span></p>
          </Card>
          <Card title="Opened most">
            <Table label="Pages opened most" head={["Page", "Times opened"]}>
              {visits.pages.map(({ slug, model, views }) => <tr key={slug}><td className="font-semibold break-words">{nameOf(slug, model)}</td><td className="tabular-nums">{views.toLocaleString("en-GB")}</td></tr>)}
            </Table>
          </Card>
        </>
      )}
      <p className="text-soft">This counts how often pages are opened, not how many people came. It uses no cookies and keeps nothing about visitors. Search engines and your own previews aren’t counted.</p>
    </div>
  );
}
