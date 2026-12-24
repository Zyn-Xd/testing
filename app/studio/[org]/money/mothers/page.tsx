import { MotherForm } from "@/components/studio/money/mother-forms";
import { Card, Empty, PageHead, Table, TextLink } from "@/components/studio/ui";
import { moneyText } from "@/lib/platform/money";
import { listMothers } from "@/lib/platform/money/mothers";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Mother agencies" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const member = await pageMember((await params).org, "money");
  const { org } = member;
  const agencies = await listMothers(member);
  const money = (amount: number) => moneyText(amount, org.currency);
  return (
    <>
      <PageHead title="Mother agencies" note="Agencies that found one of your models first, and what you owe them." />
      <div className="grid gap-5">
        {agencies.length ? (
          <Table label="Mother agencies" head={["Agency", "Models now", "Their share so far", "Paid", "Still owed"]}>
            {agencies.map((a) => <tr key={a.id}><td><TextLink href={`/studio/${org.handle}/money/mothers/${a.id}`}>{a.name}</TextLink></td><td>{a.models}</td>{[a.due, a.paid, a.due - a.paid].map((amount, i) => <td key={i} className="tabular-nums">{money(amount)}</td>)}</tr>)}
          </Table>
        ) : <Empty><p>None yet. Add one if another agency gets part of what a model earns with you.</p></Empty>}
        <Card title="Add an agency"><MotherForm handle={org.handle} /></Card>
      </div>
    </>
  );
}
