import type { Metadata } from "next";
import Link from "next/link";
import { EntryLine } from "@/components/me/entries";
import { Looked } from "@/components/me/looked";
import { TodayCard } from "@/components/me/today-card";
import { Badge, ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { agenda, unanswered } from "@/lib/platform/me/agenda";
import { newsFor } from "@/lib/platform/me/news";
import { pageModel } from "@/lib/platform/me/visit";
import { whenText } from "@/lib/platform/team/time";
import { shortDay } from "@/lib/platform/bookings/days";
import { loadOwnWork } from "@/lib/platform/models/own-page";

export const metadata: Metadata = { title: "Home" };
const NEXT = 6;

export default async function Page({ params }: { params: Promise<{ model: string }> }) {
  const visit = await pageModel((await params).model);
  const [work, news] = await Promise.all([loadOwnWork(visit), newsFor(visit)]);
  const base = `/me/${visit.model_id}`;
  const questions = unanswered(work);
  const next = agenda(work);
  return (
    <>
      <PageHead title={visit.who === "guardian" ? `${visit.name}’s work` : `Hello, ${visit.user.name.split(" ")[0]}`} note={shortDay(work.today)} />
      <Looked id={visit.model_id} />
      <TodayCard visit={visit} />
      <div className="grid gap-5">
        <Card title={questions.length ? `Waiting for you (${questions.length})` : "Waiting for you"}>
          {questions.length ? (
            <ul className="grid gap-1">
              {questions.map((q) => <li key={q.at}><Link href={`${base}/work#${q.at}`} className="flex flex-wrap items-baseline justify-between gap-x-5 rounded-[10px] py-2 hover:bg-card"><span className="wrap-anywhere"><b className="font-semibold underline underline-offset-4">{q.ask}</b> {q.about}</span>{q.day && <span className="text-soft">{shortDay(q.day)}</span>}</Link></li>)}
            </ul>
          ) : <p className="text-soft">Nothing to answer. {visit.org} will add things here.</p>}
        </Card>
        <Card title="What’s next">
          {next.length ? <ul className="grid gap-4">{next.slice(0, NEXT).map((entry) => <EntryLine key={entry.at} entry={entry} base={base} />)}</ul> : <p className="text-soft">Nothing booked yet.</p>}
          {next.length > NEXT && <p className="mt-4"><ButtonLink href={`${base}/work`} look="quiet" small>See everything</ButtonLink></p>}
        </Card>
        {news.length > 0 && (
          <Card title="What’s new">
            <ul className="grid gap-3">
              {news.map((one) => <li key={one.id} className="flex flex-wrap items-baseline gap-x-3"><Link href={`${base}/${one.path}`} className="wrap-anywhere underline decoration-line underline-offset-4 hover:decoration-current">{one.text}</Link>{one.fresh === 1 && <Badge tone="good">New</Badge>}<span className="text-sm text-soft">{whenText(one.created_at, visit.timezone)}</span></li>)}
            </ul>
          </Card>
        )}
      </div>
    </>
  );
}
