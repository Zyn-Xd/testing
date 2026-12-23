import Link from "next/link";
import { ButtonLink, Empty, PageHead, Table } from "@/components/studio/ui";
import { moneyText } from "@/lib/platform/money";
import { ages, owedByClient } from "@/lib/platform/money/overview";
import { todayFor } from "@/lib/platform/money/settings";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Who owes what" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "money");
  const list = await owedByClient(org.id, todayFor(org));
  const money = (amount: number) => (amount ? moneyText(amount, org.currency) : "–");
  const sums = ages.map((_, n) => list.reduce((sum, row) => sum + row.owed[n], 0));
  return (
    <>
      <PageHead title="Who owes what" note="Unpaid invoices for each client, by how late they are. The most overdue come first.">
        <ButtonLink href={`/studio/${org.handle}/money`} look="quiet">Back to money</ButtonLink>
      </PageHead>
      {list.length ? (
        <Table label="Who owes what" head={["Client", ...ages, "Altogether"]}>
          {list.map((row) => (
            <tr key={row.client_id ?? row.name}>
              <th scope="row" className="min-w-40 font-semibold wrap-anywhere">{row.client_id ? <Link href={`/studio/${org.handle}/clients/${row.client_id}/statement`} className="underline underline-offset-4">{row.name}</Link> : row.name}</th>
              {row.owed.map((amount, n) => <td key={ages[n]} className="whitespace-nowrap tabular-nums">{money(amount)}</td>)}
              <td className="font-semibold whitespace-nowrap tabular-nums">{money(row.total)}</td>
            </tr>
          ))}
          <tr className="font-semibold"><th scope="row">Everyone</th>{[...sums, sums.reduce((sum, amount) => sum + amount, 0)].map((amount, n) => <td key={n} className="whitespace-nowrap tabular-nums">{money(amount)}</td>)}</tr>
        </Table>
      ) : <Empty><p>Nobody owes you anything. Issued invoices show here until they’re paid.</p></Empty>}
    </>
  );
}
