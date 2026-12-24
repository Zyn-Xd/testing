import Link from "next/link";
import { shortDay } from "@/lib/platform/bookings/days";
import { moneyText } from "@/lib/platform/money";
import { lineName, type Statement } from "@/lib/platform/money/client-statement";
import type { Seller } from "@/lib/platform/money/types";
import { Button, Card, Empty, Input, Table } from "../ui";
import { PrintStyle } from "./print";

type Props = { statements: Statement[]; seller: Seller; name: string; address: string; from: string; to: string; today: string; /** Where each quote or invoice opens. */ papers: string };

/** A client's statement, the same for the agency and for the client. */
export const StatementPaper = ({ statements, seller, name, address, from, to, today, papers }: Props) => (
  <>
    <PrintStyle />
    <Card title="Dates" className="mb-5">
      <form className="flex flex-wrap items-end gap-3">
        <Input label="From" name="from" type="date" max={today} required defaultValue={from} />
        <Input label="To" name="to" type="date" max={today} required defaultValue={to} />
        <Button type="submit">Show</Button>
      </form>
    </Card>
    <article id="paper" className="grid gap-5 rounded-[10px] border border-line bg-field p-5 sm:p-8">
      <div className="flex flex-wrap justify-between gap-6">
        <div><p className="font-semibold break-words">{seller.name}</p><p className="break-words whitespace-pre-line">{seller.address}</p></div>
        <div><p className="text-soft">For</p><p className="font-semibold break-words">{name}</p><p className="break-words whitespace-pre-line">{address}</p></div>
      </div>
      <h2 className="text-2xl">Statement, {shortDay(from)} to {shortDay(to)}</h2>
      {statements.map((s) => {
        const money = (amount: number) => moneyText(amount, s.currency);
        return (
          <section key={s.currency} className="grid gap-3">
            <Table label={`Statement in ${s.currency}`} head={["Date", "What", "Amount", "Balance"]}>
              <tr><td className="whitespace-nowrap">{shortDay(from)}</td><td>Balance before</td><td /><td className="tabular-nums">{money(s.before)}</td></tr>
              {s.lines.map((line, i) => <tr key={i}><td className="whitespace-nowrap">{shortDay(line.day)}</td><td><Link href={`${papers}/${line.document_id}`} className="font-semibold underline underline-offset-4">{lineName(line)}</Link></td><td className="tabular-nums">{money(line.amount)}</td><td className="tabular-nums">{money(line.balance)}</td></tr>)}
            </Table>
            <p data-keep="" className="text-xl font-semibold">{s.after < 0 ? `We owe you ${money(-s.after)}` : s.after ? `Still to pay: ${money(s.after)}` : "Nothing to pay"}</p>
          </section>
        );
      })}
      {!statements.length && <Empty><p>Nothing invoiced or paid up to {shortDay(to)}.</p></Empty>}
      {statements.some((s) => s.after > 0) && seller.payment_details && <div data-keep=""><h3 className="mb-1.5 text-xl">How to pay</h3><p className="break-words whitespace-pre-line">{seller.payment_details}</p></div>}
    </article>
  </>
);
