import { ButtonLink, Card } from "@/components/studio/ui";
import type { AccountVisit } from "@/lib/platform/me/visit";
import { ownShoots } from "@/lib/platform/shoots/on-the-day";

/** Points at today's page on a day with confirmed work. On other days it isn't there. */
export async function TodayCard({ visit }: { visit: AccountVisit }) {
  const jobs = await ownShoots(visit);
  if (!jobs.length) return null;
  return (
    <Card title="Today" className="mb-5">
      <ul className="mb-4 grid gap-1">{jobs.map((job) => <li key={job.day + job.id} className="wrap-anywhere"><b className="font-semibold">{job.title}</b>{job.call_time && `, call time ${job.call_time}`}</li>)}</ul>
      <ButtonLink href={`/me/${visit.model_id}/day`} look="red">Open today</ButtonLink>
    </Card>
  );
}
