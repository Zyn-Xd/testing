import Link from "next/link";
import { dayName } from "@/lib/format";
import { datesText, daysBetween } from "@/lib/platform/bookings/days";
import { answerNames, dayIn } from "@/lib/platform/castings/rules";
import type { HomeAnswer, HomeJob } from "@/lib/platform/home";
import type { Shown } from "@/lib/platform/models/faces";
import { Face, Faces } from "./face";
import { Badge, Card } from "./ui";

const PORTRAITS = 8;
const NEXT = 3;
const line = "font-semibold underline underline-offset-4";

/** Who is working today, big enough to recognise. On a day off, the next job takes its place. */
export function Working({ base, today, jobs, canWrite }: { base: string; today: string; jobs: HomeJob[]; canWrite: boolean }) {
  const now = jobs.filter((job) => job.starts_on <= today);
  const first = now.length ? now : jobs.slice(0, 1);
  const next = jobs.slice(first.length, first.length + NEXT);
  return (
    <Card title={now.length || !jobs.length ? "Working today" : "Next up"}>
      {!now.length && <p className="text-soft">Nobody is working today.{!jobs.length && (canWrite ? <> Confirm a booking and the people on it show here. <Link href={`${base}/bookings`} className={line}>See bookings</Link></> : " The people on confirmed bookings show here.")}</p>}
      <ul className="grid gap-6 not-first:mt-4">{first.map((job) => <Job key={job.id} base={base} today={today} job={job} />)}</ul>
      {next.length > 0 && (
        <>
          {now.length > 0 && <h3 className="mt-6 text-xl">Next up</h3>}
          <ul className="mt-2">
            {next.map((job) => (
              <li key={job.id} className="border-t border-line first:border-0">
                <Link href={`${base}/bookings/${job.id}`} className="group flex items-center gap-3 py-2.5">
                  <Faces people={job.people} most={3} />
                  <span className="mr-auto"><b className="font-semibold wrap-anywhere group-hover:underline">{job.title}</b><span className="block text-sm wrap-anywhere text-soft">{names(job.people)}</span></span>
                  <span className="flex-none text-sm text-soft">{soon(job.starts_on)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}

/** Soon enough that the year goes without saying. */
const soon = (day: string) => dayName(day, "en", "short").replace(/ \d{4}$/, "");
const names = (people: Shown[]) => people.map((person) => person.name).join(", ") || "No models yet";

function Job({ base, today, job }: { base: string; today: string; job: HomeJob }) {
  const last = job.ends_on ?? job.starts_on;
  const length = daysBetween(job.starts_on, last) + 1;
  const when = job.starts_on > today ? datesText(job.starts_on, job.ends_on) : length > 1 ? `Day ${daysBetween(job.starts_on, today) + 1} of ${length}` : "";
  const facts = [when, job.call_time && `Call time ${job.call_time}`, job.location].filter(Boolean);
  return (
    <li className="flex flex-wrap items-end gap-x-6 gap-y-4">
      {job.people.length > 0 && (
        <ul className="flex max-w-full flex-wrap gap-3 max-sm:grid max-sm:w-full max-sm:grid-cols-2">
          {job.people.slice(0, PORTRAITS).map((person) => (
            <li key={person.id} className="sm:w-40">
              <Link href={`${base}/models/${person.id}`} className="face-link block font-semibold hover:underline">
                <span className="block overflow-hidden rounded-[10px]"><Face name={person.name} src={person.src} className="w-full rounded-none text-4xl" /></span>
                <span className="mt-1.5 block wrap-anywhere">{person.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="grow basis-40">
        <h3 className="wrap-anywhere"><Link href={`${base}/bookings/${job.id}`} className="hover:underline">{job.title}</Link></h3>
        {job.client && <p className="mt-1">{job.client}</p>}
        {facts.map((fact) => <p key={fact} className="wrap-anywhere text-soft">{fact}</p>)}
        {!job.people.length && <p className="text-soft">No models on this booking yet.</p>}
        {job.people.length > PORTRAITS && <p className="text-soft">And {job.people.length - PORTRAITS} more</p>}
      </div>
    </li>
  );
}

const tones = { yes: "good", maybe: "warn", no: "bad" } as const;

/** What clients last said on their private links, newest first. */
export function Answers({ base, today, timezone, answers }: { base: string; today: string; timezone: string; answers: HomeAnswer[] }) {
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit" });
  const when = (at: number) => { const day = dayIn(timezone, at); return day === today ? `Today, ${time.format(at)}` : soon(day); };
  return (
    <Card title="Latest from clients">
      {answers.length ? (
        <ul>
          {answers.map((a) => (
            <li key={a.link_id + a.model.id} className="border-t border-line first:border-0">
              <Link href={`${base}/castings/packages/${a.package_id}`} className="group flex gap-3.5 py-3">
                <Face name={a.model.name} src={a.model.src} className="w-14 text-lg" />
                <span className="grow">
                  <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"><b className="font-semibold wrap-anywhere group-hover:underline">{a.model.name}</b>{a.answer ? <Badge tone={tones[a.answer]}>{answerNames[a.answer]}</Badge> : <Badge>Comment</Badge>}</span>
                  {a.comment && <span className="line-clamp-2 wrap-anywhere">“{a.comment}”</span>}
                  <span className="block text-sm wrap-anywhere text-soft">{a.link}, {a.package}. {when(a.updated_at)}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : <p className="text-soft">No answers yet. Share a package with a client and what they say about each model shows here. <Link href={`${base}/castings/packages`} className={`${line} text-ink`}>See packages</Link></p>}
    </Card>
  );
}
