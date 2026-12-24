import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink, Empty, PageHead, tab, Table } from "@/components/studio/ui";
import { datesText } from "@/lib/platform/bookings/days";
import { pastJobs } from "@/lib/platform/me/past";
import { pageModel } from "@/lib/platform/me/visit";

export const metadata: Metadata = { title: "Earlier work" };

export default async function Page({ params, searchParams }: { params: Promise<{ model: string }>; searchParams: Promise<{ year?: string | string[] }> }) {
  const visit = await pageModel((await params).model);
  const { years, year, jobs } = await pastJobs(visit, (await searchParams).year);
  const base = `/me/${visit.model_id}/work`;
  const days = jobs.reduce((sum, job) => sum + job.days, 0);
  return (
    <>
      <PageHead title="Earlier work" note={jobs.length ? `${jobs.length} ${jobs.length === 1 ? "job" : "jobs"} and ${days} ${days === 1 ? "day" : "days"} in ${year}` : undefined}><ButtonLink href={base} look="quiet">What’s coming up</ButtonLink></PageHead>
      {years.length > 1 && <nav aria-label="Years" className="mb-4 flex flex-wrap gap-1">{years.map((y) => <Link key={y} href={`${base}/past?year=${y}`} aria-current={y === year ? "page" : undefined} className={tab}>{y}</Link>)}</nav>}
      {jobs.length ? (
        <Table label={`Work in ${year}`} head={["Dates", "Job", "Client"]}>
          {jobs.map((job) => <tr key={job.id}><td className="whitespace-nowrap">{datesText(job.starts_on, job.ends_on)}</td><td className="font-semibold wrap-anywhere">{job.title}</td><td className="wrap-anywhere">{job.client ?? "–"}</td></tr>)}
        </Table>
      ) : <Empty>Jobs move here once their last day has passed.</Empty>}
    </>
  );
}
