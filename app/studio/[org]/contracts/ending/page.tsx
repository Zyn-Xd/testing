import { Pages, toPage } from "@/components/studio/pages";
import type { Metadata } from "next";
import Link from "next/link";
import { DocumentTable } from "@/components/studio/contracts/document-table";
import { SubMenu } from "@/components/studio/contracts/parts";
import { Empty, PageHead, tab } from "@/components/studio/ui";
import { pageNumber } from "@/lib/platform/contracts/access";
import { todayIn } from "@/lib/platform/contracts/dates";
import { endingSoon } from "@/lib/platform/contracts/documents";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Contracts ending soon" };
const choices = [30, 60, 90];

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const member = await pageMember((await params).org);
  const query = await searchParams;
  const days = choices.find((n) => String(n) === query.days) ?? 30;
  const [page, signingPage] = [pageNumber(query.page), pageNumber(query.signing)];
  const [contracts, signing] = await Promise.all([endingSoon(member, "contracts", days, page), endingSoon(member, "signing", 7, signingPage)]);
  const base = `/studio/${member.org.handle}/contracts`;
  const table = { base, today: todayIn(member.org.timezone) };
  return (
    <>
      <PageHead title="Ending soon" />
      <SubMenu base={base} open="ending" />
      <section className="mb-12">
        <h2 className="mb-4 text-3xl">Signed contracts that end soon</h2>
        <nav aria-label="How far ahead" className="mb-4 flex flex-wrap gap-2">{choices.map((n) => <Link key={n} href={`${base}/ending?days=${n}`} aria-current={n === days ? "page" : undefined} className={tab}>{n} days</Link>)}</nav>
        {contracts.documents.length ? <DocumentTable label="Contracts that end soon" {...table} documents={contracts.documents} /> : <Empty><p>No signed contract ends in the next {days} days. Only contracts with an end date can appear here.</p></Empty>}
        <Pages to={toPage(`${base}/ending`, { days: String(days), signing: String(signingPage) })} page={page} more={contracts.more} />
      </section>
      <section>
        <h2 className="mb-4 text-3xl">Running out of time to sign</h2>
        {signing.documents.length ? <DocumentTable label="Contracts running out of time to sign" {...table} documents={signing.documents} /> : <Empty><p>Nothing needs signing within the next 7 days.</p></Empty>}
        <Pages to={toPage(`${base}/ending`, { days: String(days), page: String(page) }, "signing")} page={signingPage} more={signing.more} />
      </section>
    </>
  );
}
