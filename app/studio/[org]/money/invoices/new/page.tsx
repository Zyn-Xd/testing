import { EditorFor } from "@/components/studio/money/editor-for";
import { StartButton } from "@/components/studio/money/start-buttons";
import { Card, PageHead } from "@/components/studio/ui";
import { invoiceStarts } from "@/lib/platform/money/documents";
import { numberText } from "@/lib/platform/money/sums";
import { moneyText } from "@/lib/platform/money";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "New invoice" };

const row = "flex flex-wrap items-center justify-between gap-3";

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ expense?: string }> }) {
  const { org } = await pageMember((await params).org, "money");
  const { expense } = await searchParams;
  const { jobs, quotes } = await invoiceStarts(org.id);
  return (
    <>
      <PageHead title="New invoice" />
      {!expense && jobs.length + quotes.length > 0 && (
        <Card title="Start from" className="mb-5">
          <p className="mb-4">Each booking or accepted quote can have one invoice at a time.</p>
          <ul className="grid gap-3">
            {quotes.map((q) => <li key={q.id} className={row}><span>{numberText("quote", q.number)}, {q.bill_name}, {moneyText(q.total, org.currency)}</span><StartButton handle={org.handle} from="quote" id={q.id} label="Use this quote" about={numberText("quote", q.number)} /></li>)}
            {jobs.map((j) => <li key={j.id} className={row}><span>{j.title}{j.client && `, ${j.client}`}, model fees of {moneyText(j.fees, org.currency)}</span><StartButton handle={org.handle} from="job" id={j.id} label="Use this booking" about={j.title} /></li>)}
          </ul>
        </Card>
      )}
      <EditorFor org={org} kind="invoice" expense={expense} />
    </>
  );
}
