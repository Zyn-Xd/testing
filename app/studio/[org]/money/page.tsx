import Link from "next/link";
import { Figures, linkStyle } from "@/components/studio/money/parts";
import { Pick } from "@/components/studio/pick";
import { Card, PageHead, Table } from "@/components/studio/ui";
import { monthName, monthOf } from "@/lib/format";
import { ages, getOverview } from "@/lib/platform/money/overview";
import { todayFor } from "@/lib/platform/money/settings";
import { moneyText } from "@/lib/platform/money";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Money" };

const closer = [["runs", "Pay several models at once"], ["bookings", "What each booking made"], ["tax", "Tax summary"], ["credit", "Clients’ credit"]];
const sheets = [["invoices", "Invoices"], ["credits", "Credit notes"], ["payments", "Payments"], ["expenses", "Expenses"], ["payouts", "Payments to models"], ["charges", "Advances and costs"], ["mothers", "Payments to mother agencies"]];

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "money");
  const today = todayFor(org);
  const sums = await getOverview(org.id, today);
  const money = (amount: number) => moneyText(amount, org.currency);
  const [notDue, ...late] = sums.ages;
  const overdue = late.reduce((sum, age) => sum + age.owed, 0);
  const received = sums.months.reduce((sum, month) => sum + month.received, 0);
  const year = Number(today.slice(0, 4));
  return (
    <>
      <PageHead title="Money" />
      <div className="grid gap-5">
        <Figures items={[
          { name: "Received in the last 12 months", value: money(received) },
          { name: "Clients still owe", value: money(notDue.owed + overdue) },
          { name: "Of that, overdue", value: money(overdue) },
          { name: "Owed to models", value: money(sums.owed_models) },
          ...(sums.owed_mothers ? [{ name: "Owed to mother agencies", value: money(sums.owed_mothers) }] : []),
        ]} />
        {(sums.drafts > 0 || sums.to_rebill > 0 || sums.to_refund > 0) && (
          <Card title="To do">
            <ul>
              {sums.drafts > 0 && <li><Link href={`/studio/${org.handle}/money/invoices?show=draft`} className={linkStyle}>{sums.drafts === 1 ? "1 draft invoice" : `${sums.drafts} draft invoices`} to finish</Link></li>}
              {sums.to_rebill > 0 && <li><Link href={`/studio/${org.handle}/money/expenses`} className={linkStyle}>{money(sums.to_rebill)} of expenses to charge to clients</Link></li>}
              {sums.to_refund > 0 && <li><Link href={`/studio/${org.handle}/money/invoices?show=paid`} className={linkStyle}>{money(sums.to_refund)} to refund to clients</Link></li>}
            </ul>
          </Card>
        )}
        <section><h2 className="mb-4 text-3xl">Unpaid invoices by age</h2>
          <Table label="Unpaid invoices by age" head={["Age", "Invoices", "Still owed"]}>
            {sums.ages.map((age) => <tr key={age.late}><td>{ages[age.late]}</td><td className="tabular-nums">{age.count}</td><td className="tabular-nums">{money(age.owed)}</td></tr>)}
          </Table>
          <Link href={`/studio/${org.handle}/money/owed`} className={linkStyle}>See who owes it</Link>
        </section>
        <section><h2 className="mb-4 text-3xl">Month by month</h2>
          <Table label="Month by month" head={["Month", "Invoiced", "Received", "Expenses", "Paid to models"]}>
            {sums.months.map((m) => <tr key={m.month}><td className="whitespace-nowrap">{monthName(monthOf(`${m.month}-01`))}</td>{[m.invoiced, m.received, m.spent, m.paid_out].map((amount, i) => <td key={i} className="tabular-nums">{money(amount)}</td>)}</tr>)}
          </Table>
          <p className="mt-3 text-soft">Amounts include tax. Invoiced has credit notes taken off, and received has refunds taken off.</p>
        </section>
        <Card title="Look closer">
          <ul className="grid gap-x-6 sm:grid-cols-2">
            {closer.map(([path, name]) => <li key={path}><Link href={`/studio/${org.handle}/money/${path}`} className={linkStyle}>{name}</Link></li>)}
          </ul>
        </Card>
        <Card title="Download for a spreadsheet">
          <form className="flex flex-wrap items-end gap-3" method="get">
            <Pick label="Year" name="year" empty="All years" options={[0, 1, 2, 3, 4, 5].map((n) => [String(year - n), String(year - n)] as const)} />
            {sheets.map(([sheet, name]) => <button key={sheet} type="submit" formAction={`/api/studio/${org.handle}/money/export/${sheet}`} className="min-h-12 rounded-full border-2 border-line px-[18px] font-semibold hover:border-ink">{name}</button>)}
          </form>
        </Card>
      </div>
    </>
  );
}
