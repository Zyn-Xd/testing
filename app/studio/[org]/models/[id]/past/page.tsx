import Link from "next/link";
import { Badge, ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { datesText } from "@/lib/platform/bookings/days";
import { modelPast } from "@/lib/platform/models/past";
import { loadModel } from "../load";

export const metadata = { title: "Earlier work" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { member, model } = await loadModel(params);
  const { work, dates, most } = await modelPast(member, model.id);
  const base = `/studio/${member.org.handle}`;
  const row = "flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-line py-3 first:border-0";
  return (
    <>
      <PageHead title={`${model.name}’s earlier work`} note={`Bookings and dates that are over, newest first.${work.length === most || dates.length === most ? ` Only the last ${most} of each are shown.` : ""}`}>
        <ButtonLink href={`${base}/models/${model.id}`} look="quiet">Back to {model.name}</ButtonLink>
      </PageHead>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Card title="Bookings">
          {work.length === 0 && <p>No earlier bookings yet. They move here once their last day has passed.</p>}
          <ul>
            {work.map((job) => (
              <li key={job.id} className={row}>
                <Link href={`${base}/bookings/${job.id}`} className="font-semibold wrap-anywhere underline underline-offset-4">{job.title}</Link>
                <span className="text-soft wrap-anywhere">{[job.client, datesText(job.startsOn, job.endsOn)].filter(Boolean).join(", ")}</span>
                {!job.done && <Badge tone="warn">Not marked as done</Badge>}
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Away and travelling">
          {dates.length === 0 && <p>No earlier dates.</p>}
          <ul>
            {dates.map((date) => (
              <li key={date.id} className={row}>
                <b className="font-semibold">{datesText(date.startsOn, date.endsOn)}</b>
                <span>{date.kind === "travel" ? "Travelling" : "Unavailable"}</span>
                {date.note && <span className="text-soft wrap-anywhere">{date.note}</span>}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
