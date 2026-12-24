import type { ReactNode } from "react";
import { shortDay } from "@/lib/platform/bookings/days";
import { moneyText } from "@/lib/platform/money";
import { chargeNames } from "@/lib/platform/money/charge-kinds";
import { type YearKind, yearKinds, yearNames, yearText } from "@/lib/platform/money/periods";
import { ROWS, type YearStatement } from "@/lib/platform/money/year";
import { Pick } from "../pick";
import { Button, Card, Table } from "../ui";
import { PrintStyle } from "./print";

type Props = { statement: YearStatement; kind: YearKind; year: number; latest: number; model: string; from: string; address?: string; currency: string; own?: boolean };

/** One model's year, the same for the agency and for the model. */
export function YearPaper({ statement, kind, year, latest, model, from, address, currency, own = false }: Props) {
  const { sums, after, work, payouts, charges, more } = statement;
  const money = (amount: number) => moneyText(amount, currency);
  const you = own ? "you" : "them";
  const lines: [string, number][] = [
    [`Owed to ${you} on ${shortDay(statement.from)}`, sums.before],
    ["Earned before commission", sums.net],
    ["Commission", -sums.fee],
    ["Advances and costs", -sums.charged],
    [`Paid to ${you}`, -sums.paid],
  ];
  return (
    <>
      <PrintStyle />
      <Card title="Which year" className="mb-5">
        <form className="flex flex-wrap items-end gap-3">
          <Pick label="Years run" name="kind" defaultValue={kind} options={yearKinds.map((name) => [name, yearNames[name]] as const)} />
          <Pick label="Year" name="year" defaultValue={String(year)} options={Array.from({ length: 10 }, (_, n) => [String(latest - n), kind === "calendar" ? String(latest - n) : yearText(kind, latest - n)] as const)} />
          <Button type="submit">Show</Button>
        </form>
      </Card>
      <article id="paper" className="grid gap-5 rounded-[10px] border border-line bg-field p-5 sm:p-8">
        <div className="flex flex-wrap justify-between gap-6">
          <div><p className="font-semibold wrap-anywhere">{from}</p>{address && <p className="wrap-anywhere whitespace-pre-line">{address}</p>}</div>
          <div><p className="text-soft">For</p><p className="font-semibold wrap-anywhere">{model}</p></div>
        </div>
        <h2 className="text-2xl">{`Year statement, ${shortDay(statement.from)} to ${shortDay(statement.to)}`}</h2>
        <dl data-keep="" className="max-w-xl">
          {lines.map(([name, amount]) => <Line key={name} name={name}>{amount < 0 ? `−${money(-amount)}` : money(amount)}</Line>)}
          <Line name={after < 0 ? `${own ? "You’ve" : "They’ve"} had too much, on ${shortDay(statement.to)}` : `Still owed on ${shortDay(statement.to)}`} strong>{money(Math.abs(after))}</Line>
        </dl>
        {work.length > 0 && <Table label="Work" head={["Invoiced", "Work", "Fee", "Commission", own ? "Yours" : "Their share"]}>{work.map((e) => <tr key={e.id}><td className="whitespace-nowrap">{shortDay(e.issued_on)}</td><td className="min-w-40 wrap-anywhere">{e.description}<span className="block text-soft">{e.bill_name}</span></td>{[e.net, e.fee, e.share].map((amount, n) => <td key={n} className="tabular-nums">{money(amount)}</td>)}</tr>)}</Table>}
        {payouts.length > 0 && <Table label="Paid" head={["Paid", "Amount", "Note"]}>{payouts.map((p) => <tr key={p.id}><td className="whitespace-nowrap">{shortDay(p.paid_on)}</td><td className="tabular-nums">{money(p.amount)}</td><td className="wrap-anywhere">{p.note || "–"}</td></tr>)}</Table>}
        {charges.length > 0 && <Table label="Advances and costs" head={["Date", "Kind", "For", "Amount"]}>{charges.map((c) => <tr key={c.id}><td className="whitespace-nowrap">{shortDay(c.charged_on)}</td><td>{chargeNames[c.kind]}</td><td className="wrap-anywhere">{c.what}</td><td className="tabular-nums">{money(c.amount)}</td></tr>)}</Table>}
        {!work.length && !payouts.length && !charges.length && <p className="text-soft">Nothing was invoiced or paid in this year.</p>}
        {more && <p>{`Each list shows its first ${ROWS} rows. The sums count everything.`}</p>}
        <p className="text-soft">Work counts on the day the client was invoiced, before tax, with anything credited since taken off. This is a record of what was earned and paid, not a tax document. Check it with an accountant before using it for one.</p>
      </article>
    </>
  );
}
const Line = ({ name, strong, children }: { name: string; strong?: boolean; children: ReactNode }) => <div className={`flex justify-between gap-6 border-t py-2 ${strong ? "border-ink text-lg font-semibold" : "border-line"}`}><dt>{name}</dt><dd className="tabular-nums">{children}</dd></div>;
