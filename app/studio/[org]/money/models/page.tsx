import { Pages, toPage } from "@/components/studio/pages";
import Link from "next/link";
import { pageFrom } from "@/components/studio/money/parts";
import { Empty, PageHead, Table } from "@/components/studio/ui";
import { listModelTotals } from "@/lib/platform/money/payouts";
import { moneyText } from "@/lib/platform/money";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "What models are owed" };

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ page?: string }> }) {
  const { org } = await pageMember((await params).org, "money");
  const page = pageFrom((await searchParams).page);
  const { rows, more } = await listModelTotals(org.id, page);
  const money = (amount: number) => moneyText(amount, org.currency);
  const base = `/studio/${org.handle}/money/models`;
  return (
    <>
      <PageHead title="What models are owed" note="Their fees on issued invoices, less your commission." />
      {rows.length ? (
        <Table label="What models are owed" head={["Model", "Earned", "Paid out", "Still owed", "Of that, client has paid"]}>
          {rows.map((m) => <tr key={m.id}><td><Link href={`${base}/${m.id}`} className="font-semibold underline underline-offset-4">{m.name}</Link></td>{[m.earned, m.paid_out, m.earned - m.paid_out, Math.max(Math.min(m.ready, m.earned) - m.paid_out, 0)].map((amount, i) => <td key={i} className="tabular-nums">{money(amount)}</td>)}</tr>)}
        </Table>
      ) : <Empty><p>Nothing yet. When you issue an invoice with a model chosen on a line, their share shows up here.</p></Empty>}
      <Pages page={page} more={more} to={toPage(base)} />
    </>
  );
}
