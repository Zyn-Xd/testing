import { RateForm, RateRow } from "@/components/studio/money/rates";
import { Card, Empty, PageHead } from "@/components/studio/ui";
import { listRates } from "@/lib/platform/money/rates";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Rates" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "money");
  const rates = await listRates(org.id);
  return (
    <>
      <PageHead title="Rates" note="Your usual prices. Add them to a quote or invoice with one press, then change anything you like there." />
      <div className="grid gap-5">
        {rates.length ? <Card><ul>{rates.map((rate) => <RateRow key={rate.id} handle={org.handle} rate={rate} currency={org.currency} />)}</ul></Card> : <Empty><p>No rates yet. Most agencies start with a day, a half day and an hour, then usage as a percentage.</p></Empty>}
        <Card title="Add a rate"><RateForm handle={org.handle} /></Card>
      </div>
    </>
  );
}
