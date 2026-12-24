import { Pages } from "@/components/studio/pages";
import Link from "next/link";
import { ExpenseActions, ExpenseForm } from "@/components/studio/money/expense-form";
import { linkStyle, pageFrom } from "@/components/studio/money/parts";
import { Pick } from "@/components/studio/pick";
import { Button, Card, Empty, PageHead, Table } from "@/components/studio/ui";
import { dayName } from "@/lib/format";
import { listCore } from "@/lib/platform/core";
import { expenseSums, listExpenses, readExpenseFilter } from "@/lib/platform/money/expenses";
import { todayFor } from "@/lib/platform/money/settings";
import { expenseCategories } from "@/lib/platform/money/types";
import { numberText } from "@/lib/platform/money/sums";
import { moneyText } from "@/lib/platform/money";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Expenses" };

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<{ page?: string; year?: string; category?: string }> }) {
  const { org } = await pageMember((await params).org, "money");
  const query = await searchParams;
  const page = pageFrom(query.page);
  const filter = readExpenseFilter(query.year, query.category);
  const [{ rows, more }, { sums, years }, clients, jobs] = await Promise.all([listExpenses(org.id, page, filter), expenseSums(org.id, filter), listCore("clients", org.id), listCore("jobs", org.id)]);
  const base = `/studio/${org.handle}/money`;
  const choices = { handle: org.handle, today: todayFor(org), clients: clients.map((c) => ({ value: c.id, name: c.name })), jobs: jobs.map((j) => ({ value: j.id, name: j.title })) };
  const filtered = Boolean(filter.year || filter.category);
  const address = (part: Record<string, string>) => `${base}/expenses?${new URLSearchParams(Object.entries({ ...filter, ...part }).filter(([, value]) => value))}`;
  return (
    <>
      <PageHead title="Expenses" />
      <Card title="Add an expense" className="mb-5"><ExpenseForm {...choices} /></Card>
      {years.length > 0 && (
        <Card title="What it went on" className="mb-5">
          <form className="mb-4 flex flex-wrap items-end gap-3">
            <Pick label="Year" name="year" empty="All years" options={years.map((year) => ({ value: year, name: year }))} defaultValue={filter.year} />
            <Pick label="Category" name="category" empty="All categories" options={expenseCategories.map((name) => ({ value: name, name: name }))} defaultValue={filter.category} />
            <Button type="submit" look="quiet">Show</Button>
            {filtered && <Link href={`${base}/expenses`} className={linkStyle}>Show all</Link>}
          </form>
          <ul>
            {sums.map(({ category, count, amount }) => (
              <li key={category} className="flex flex-wrap justify-between gap-x-4 border-t border-line first:border-0">
                <Link href={address({ category })} aria-current={category === filter.category ? "true" : undefined} className={`${linkStyle} no-underline hover:underline aria-[current]:underline`}>{category}</Link>
                <span className="content-center tabular-nums"><span className="text-soft">{count === 1 ? "1 expense" : `${count} expenses`}, </span><b>{moneyText(amount, org.currency)}</b></span>
              </li>
            ))}
            <li className="flex justify-between gap-4 border-t-2 border-line py-2.5 font-semibold"><span>{filter.year || "All years"}</span><span className="tabular-nums">{moneyText(sums.reduce((sum, row) => sum + row.amount, 0), org.currency)}</span></li>
          </ul>
        </Card>
      )}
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
      ) : <Empty><p>{filtered ? "No expenses match. Try another year or category." : "No expenses yet. Add the first one above."}</p></Empty>}
      <Pages page={page} more={more} to={(n) => address({ page: String(n) })} />
    </>
  );
}
