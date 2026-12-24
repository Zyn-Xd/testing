import Link from "next/link";
import { Badge, ButtonLink, Empty, PageHead, Table } from "@/components/studio/ui";
import { moneyText } from "@/lib/platform/money";
import { listCredit } from "@/lib/platform/money/credit-terms";
import { isOver } from "@/lib/platform/money/credit-words";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Clients’ credit" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "money");
  const list = await listCredit(org);
  const [look, fine] = [list.filter((one) => one.on_stop || isOver(one)), list.filter((one) => !one.on_stop && !isOver(one))];
  const table = (label: string, rows: typeof list) => (
    <Table label={label} head={["Client", "Owes", "Limit", "Stands"]}>
      {rows.map((one) => (
        <tr key={one.client_id}>
          <td className="min-w-40 wrap-anywhere"><Link href={`/studio/${org.handle}/clients/${one.client_id}`} className="font-semibold underline underline-offset-4">{one.name}</Link>{one.on_stop === 1 && <span className="block text-soft">{one.reason}</span>}</td>
          <td className="tabular-nums">{moneyText(one.owed, org.currency)}</td>
          <td className="tabular-nums">{one.credit_limit === null ? "None" : moneyText(one.credit_limit, org.currency)}</td>
          <td><span className="flex flex-wrap gap-1.5">{one.on_stop === 1 && <Badge tone="bad">on stop</Badge>}{isOver(one) && <Badge tone="warn">{`${moneyText(one.owed - one.credit_limit!, org.currency)} over`}</Badge>}{!one.on_stop && !isOver(one) && <Badge tone="good">within it</Badge>}</span></td>
        </tr>
      ))}
    </Table>
  );
  return (
    <>
      <PageHead title="Clients’ credit" note="Who is over the limit you gave them, or on stop. Set it on each client’s own page."><ButtonLink href={`/studio/${org.handle}/money/owed`} look="quiet">Who owes what</ButtonLink></PageHead>
      {list.length ? (
        <div className="grid gap-5">
          <section><h2 className="mb-4 text-3xl">To look at</h2>{look.length ? table("To look at", look) : <Empty><p>Nobody is over their limit or on stop.</p></Empty>}</section>
          {fine.length > 0 && <section><h2 className="mb-4 text-3xl">Within their limit</h2>{table("Within their limit", fine)}</section>}
          <p className="text-soft">{`Counts unpaid issued invoices in ${org.currency}, with tax.`}</p>
        </div>
      ) : <Empty><p>No client has a limit yet. Open one from Clients and fill in Credit.</p></Empty>}
    </>
  );
}
