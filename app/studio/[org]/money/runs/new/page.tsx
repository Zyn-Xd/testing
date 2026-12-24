import { choiceOf } from "@/components/studio/money/run-choices";
import { RunForm } from "@/components/studio/money/run-form";
import { Empty, PageHead } from "@/components/studio/ui";
import { monthName, monthOf } from "@/lib/format";
import { MOST_LINES, owedModels } from "@/lib/platform/money/pay-runs";
import { todayFor } from "@/lib/platform/money/settings";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "New pay run" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "money");
  const { rows, more } = await owedModels(org.id);
  return (
    <>
      <PageHead title="New pay run" note="Everyone who’s owed something, after commission, advances and costs." />
      {more && <p className="mb-4">{`These are the first ${MOST_LINES}. Pay them, then start another run for the rest.`}</p>}
      {rows.length ? <RunForm handle={org.handle} currency={org.currency} choices={rows.map(choiceOf(Date.now()))} reference={`Pay ${monthName(monthOf(todayFor(org)))}`} /> : <Empty><p>Nobody is owed anything. A model’s share counts from the day you issue an invoice with them on a line.</p></Empty>}
    </>
  );
}
