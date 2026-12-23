import Link from "next/link";
import { ExpenseActions, ExpenseForm } from "@/components/studio/money/expense-form";
import { linkStyle, Pages, pageFrom } from "@/components/studio/money/parts";
import { Card, Empty, PageHead, Table } from "@/components/studio/ui";
import { dayName } from "@/lib/format";
import { listCore } from "@/lib/platform/core";
import { listExpenses } from "@/lib/platform/money/expenses";
import { todayFor } from "@/lib/platform/money/settings";
import { numberText } from "@/lib/platform/money/sums";
import { moneyText } from "@/lib/platform/money";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Expenses" };

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ page?: string }> }) {
  const { org } = await pageMember((await params).org, "money");
  const page = pageFrom((await searchParams).page);
  const [{ rows, more }, clients, jobs] = await Promise.all([listExpenses(org.id, page), listCore("clients", org.id), listCore("jobs", org.id)]);
  const base = `/studio/${org.handle}/money`;
  const choices = { handle: org.handle, today: todayFor(org), clients: clients.map((c) => ({ value: c.id, label: c.name })), jobs: jobs.map((j) => ({ value: j.id, label: j.title })) };
  return (
    <>
      <PageHead title="Expenses" />
      <Card title="Add an expense" className="mb-5"><ExpenseForm {...choices} /></Card>
      {rows.length ? (
        <Table label="Expenses" head={["Date", "For", "Category", "Amount", "Charge to client", "Actions"]}>
          {rows.map((e) => (
            <tr key={e.id} className="align-top">
              <td className="whitespace-nowrap">{dayName(e.spent_on, "en", "short")}</td>
              <td className="break-words">{e.description}{e.supplier && <span className="block text-soft">{e.supplier}</span>}</td>
              <td>{e.category}</td>
              <td className="tabular-nums">{moneyText(e.amount, org.currency)}</td>
              <td>{!e.rebill ? "No" : e.document_id ? <>{e.client_name} <Link href={`${base}/documents/${e.document_id}`} className={linkStyle}>{e.document_number === null ? "On a draft invoice" : numberText("invoice", e.document_number)}</Link></> : e.client_id ? <>{e.client_name} <Link href={`${base}/invoices/new?expense=${e.id}`} className={linkStyle}>Put on an invoice</Link></> : "The client was deleted"}</td>
              <td>{e.document_id ? <span className="text-soft">Fixed while it’s on an invoice</span> : <ExpenseActions {...choices} expense={e} />}</td>
            </tr>
          ))}
        </Table>
      ) : <Empty><p>No expenses yet. Add the first one above.</p></Empty>}
      <Pages page={page} more={more} href={(n) => `${base}/expenses?page=${n}`} />
    </>
  );
}
