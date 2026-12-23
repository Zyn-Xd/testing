import Link from "next/link";
import { Faces } from "@/components/studio/face";
import { Answers, Working } from "@/components/studio/home";
import { ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { Week } from "@/components/studio/week";
import { dayName } from "@/lib/format";
import { homeNews } from "@/lib/platform/home";
import { facesOf, peopleOn } from "@/lib/platform/models/faces";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { getSafety } from "@/lib/platform/team/safety";
import { daysFrom, type WeekJob } from "@/lib/platform/week";
import { env } from "@/lib/server/env";

export const metadata = { title: "Today" };

const ROWS = 12;
/** The order a new workspace is easiest to fill in. */
const starts = [
  { path: "models/new", name: "Add a model", why: "Their name is enough to begin. Photos and measurements can follow." },
  { path: "clients/new", name: "Add a client", why: "The brand or magazine you work for." },
  { path: "bookings/new", name: "Add a booking", why: "The job, its dates and the client. Then choose the models." },
];
type Waiting = { id: string; title: string; status: "enquiry" | "option"; starts_on: string | null; client: string | null };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const member = await pageMember((await params).org);
  const { org, role, user } = member;
  const base = `/studio/${org.handle}`;
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: org.timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const days = daysFrom(today, 7);
  const last = days[6];
  const [models, jobs, waiting, total] = await env.DB.batch<Record<string, unknown>>([
    // Models with something on this week come first.
    env.DB.prepare(
      `SELECT m.id, m.name FROM models m WHERE m.org_id = ?1 AND m.status = 'active'
       ORDER BY EXISTS (SELECT 1 FROM job_models jm JOIN jobs j ON j.id = jm.job_id AND j.org_id = ?1 WHERE jm.model_id = m.id AND jm.org_id = ?1 AND j.status IN ('option', 'confirmed') AND j.starts_on <= ?3 AND coalesce(j.ends_on, j.starts_on) >= ?2) DESC, m.name LIMIT ?4`,
    ).bind(org.id, today, last, ROWS),
    env.DB.prepare(
      `SELECT j.id, j.title, j.status, j.starts_on, j.ends_on, jm.model_id, c.name AS client FROM jobs j JOIN job_models jm ON jm.job_id = j.id AND jm.org_id = ?1 LEFT JOIN clients c ON c.id = j.client_id AND c.org_id = ?1
       WHERE j.org_id = ?1 AND j.status IN ('option', 'confirmed') AND j.starts_on <= ?3 AND coalesce(j.ends_on, j.starts_on) >= ?2 LIMIT 500`,
    ).bind(org.id, today, last),
    env.DB.prepare(
      `SELECT j.id, j.title, j.status, j.starts_on, c.name AS client FROM jobs j LEFT JOIN clients c ON c.id = j.client_id AND c.org_id = ?1
       WHERE j.org_id = ?1 AND j.status IN ('enquiry', 'option') ORDER BY j.starts_on IS NULL, j.starts_on, j.created_at LIMIT 16`,
    ).bind(org.id),
    env.DB.prepare("SELECT count(*) AS count FROM models WHERE org_id = ? AND status = 'active'").bind(org.id),
  ]);
  const roster = models.results as { id: string; name: string }[];
  const open = waiting.results as Waiting[];
  const [safety, faces, news, people] = await Promise.all([getSafety(user.id), facesOf(org, roster.map((m) => m.id)), homeNews(member, today), peopleOn(org, open.map((job) => job.id))]);
  const count = Number(total.results[0]?.count ?? 0);
  const write = can(role, "write");
  const lists = [
    { title: "Enquiries to answer", none: "No open enquiries.", list: open.filter((job) => job.status === "enquiry") },
    { title: "Options to settle", none: "No options on hold.", list: open.filter((job) => job.status === "option") },
  ];
  return (
    <>
      <PageHead title="Today" note={dayName(today)}>
        {write && <ButtonLink look="quiet" href={`${base}/models/new`}>Add a model</ButtonLink>}
        {write && <ButtonLink look="red" href={`${base}/bookings/new`}>Add a booking</ButtonLink>}
      </PageHead>
      {roster.length ? (
        <>
          <div className="mb-6 grid items-start gap-4 lg:grid-cols-[1.5fr_1fr]">
            <Working base={base} today={today} jobs={news.jobs} canWrite={write} />
            <Answers base={base} today={today} timezone={org.timezone} answers={news.answers} />
          </div>
          <h2 className="mb-3 text-2xl">The next seven days</h2>
          <Week base={base} days={days} models={roster.map((m) => ({ ...m, src: faces[m.id] ?? null }))} jobs={jobs.results as WeekJob[]} />
          <p className="mt-2 max-w-none text-sm text-soft">Solid is confirmed, dashed is an option.{count > ROWS && <> Showing {ROWS} of {count} models. <Link href={`${base}/models`} className="font-semibold underline">See all models</Link></>}</p>
        </>
      ) : (
        <Card title="Start here">
          <p>Do these in order. Your week shows on this page once you have a model.</p>
          <ol className="mt-3">
            {starts.map(({ path, name, why }, i) => (
              <li key={path} className="border-t border-line first:border-0"><Link href={`${base}/${path}`} className="flex gap-4 py-3 hover:underline"><span className="w-4 flex-none text-soft">{i + 1}</span><span><b>{name}</b><span className="block text-soft">{why}</span></span></Link></li>
            ))}
          </ol>
        </Card>
      )}
      <div className="mt-6 grid items-start gap-4 md:grid-cols-2">
        {lists.map(({ title, none, list }) => (
          <Card key={title} title={title}>
            {list.length ? (
              <ul>{list.map((job) => (
                <li key={job.id} className="border-t border-line first:border-0"><Link href={`${base}/bookings/${job.id}`} className="flex items-center gap-3 py-2.5 hover:underline"><Faces people={people[job.id] ?? []} most={3} /><span className="mr-auto font-semibold wrap-anywhere">{job.title}{job.client && <span className="block text-sm font-normal text-soft">{job.client}</span>}</span><span className="flex-none text-sm text-soft">{job.starts_on ? dayName(job.starts_on, "en", "short") : "No date"}</span></Link></li>
              ))}</ul>
            ) : <p className="text-soft">{none}</p>}
          </Card>
        ))}
      </div>
      {safety.codesLeft === 0 && (
        <p className="mt-6 rounded-[14px] bg-card px-5 py-4"><b>You have no recovery codes.</b> If you forget your password, they’re the only way back into your account. <Link href="/account" className="font-semibold underline underline-offset-4">Make some now</Link></p>
      )}
    </>
  );
}
