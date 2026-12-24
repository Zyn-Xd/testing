import Link from "next/link";
import { Card } from "@/components/studio/ui";
import { datesText } from "@/lib/platform/bookings/days";
import type { OwnWork } from "@/lib/platform/models/own-page";

/** Confirmed jobs with a page of their own, only in an account. */
export function ItineraryLinks({ base, jobs }: { base: string; jobs: OwnWork["jobs"] }) {
  const sure = jobs.filter(({ status }) => status === "confirmed");
  if (!sure.length) return null;
  return (
    <Card title="Itineraries">
      <p className="mb-3 text-soft">Each confirmed job with your travel in order, to print or put in your calendar.</p>
      <ul>{sure.map((job) => <li key={job.id}><Link href={`${base}/work/${job.id}`} className="inline-flex min-h-11 flex-wrap items-center gap-x-3 wrap-anywhere"><b className="font-semibold underline underline-offset-4">{job.title}</b><span className="text-soft">{datesText(job.starts_on, job.ends_on)}</span></Link></li>)}</ul>
    </Card>
  );
}
