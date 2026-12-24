import type { Metadata } from "next";
import Link from "next/link";
import { EntryLine } from "@/components/me/entries";
import { ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { agenda, unanswered } from "@/lib/platform/me/agenda";
import { markSeen, pageModel } from "@/lib/platform/me/visit";
import { shortDay } from "@/lib/platform/bookings/days";
import { loadOwnWork } from "@/lib/platform/models/own-page";

export const metadata: Metadata = { title: "Home" };
const NEXT = 6;

export default async function Page({ params }: { params: Promise<{ model: string }> }) {
  const visit = await pageModel((await params).model);
  const [work] = await Promise.all([loadOwnWork(visit), markSeen(visit)]);
  const base = `/me/${visit.model_id}`;
  const questions = unanswered(work);
  const next = agenda(work);
  return (
    <>
      <PageHead title={visit.who === "guardian" ? `${visit.name}’s work` : `Hello, ${visit.user.name.split(" ")[0]}`} note={shortDay(work.today)} />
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
      </div>
    </>
  );
}
