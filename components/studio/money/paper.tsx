import { dayName } from "@/lib/format";
import type { PaperLine, SharedDocument } from "@/lib/platform/money/links";
import { hundredths, numberText, taxByRate } from "@/lib/platform/money/sums";
import { kindNames, type Seller } from "@/lib/platform/money/types";
import { moneyText } from "@/lib/platform/money";
import { PrintStyle } from "./print";

const Row = ({ name, value, strong }: { name: string; value: string; strong?: boolean }) => (
  <div className={`flex justify-between gap-6 py-1.5 ${strong ? "border-t-2 border-ink text-xl font-semibold" : ""}`}><dt>{name}</dt><dd className="tabular-nums">{value}</dd></div>
);
const Words = ({ title, children }: { title: string; children: string }) => (children ? <div data-keep="" className="mt-7"><h3 className="mb-1.5 text-2xl">{title}</h3><p className="break-words whitespace-pre-line">{children}</p></div> : null);

/** An issued quote, invoice or credit note, as the client sees it on screen and on paper. */
export function Paper({ doc, lines, credits }: { doc: SharedDocument; lines: PaperLine[]; credits?: number | null }) {
  const seller = JSON.parse(doc.seller) as Seller;
  const money = (amount: number) => moneyText(amount, doc.currency);
  const taxed = lines.some((line) => line.tax_rate > 0);
  const isInvoice = doc.kind === "invoice";
  return (
    <>
      <PrintStyle />
      <article id="paper" className="rounded-[28px] border-2 border-line bg-page p-6 sm:p-10">
        {doc.state === "void" && <p className="mb-6 rounded-[14px] bg-card px-5 py-3 font-semibold">This {kindNames[doc.kind].toLowerCase()} was cancelled. Please ignore it.</p>}
        <div className="flex flex-wrap justify-between gap-8">
          <div><p className="text-xl font-semibold break-words">{seller.name}</p><p className="break-words whitespace-pre-line">{seller.address}</p>{seller.tax_number && <p>Tax number: {seller.tax_number}</p>}</div>
          <div className="sm:text-right">
            <h1 className="mb-2 text-5xl">{kindNames[doc.kind]}</h1>
            <p className="font-semibold">{numberText(doc.kind, doc.number)}</p>
            {doc.issued_on && <p>Date: {dayName(doc.issued_on)}</p>}
            {doc.due_on && <p>{doc.kind === "quote" ? "Open until" : "Pay by"}: {dayName(doc.due_on)}</p>}
            {credits && <p>Credits invoice {numberText("invoice", credits)}</p>}
            {doc.reference && <p className="break-words">Your reference: {doc.reference}</p>}
          </div>
        </div>
        <div className="my-8"><p className="text-soft">For</p><p className="font-semibold break-words">{doc.bill_name}</p><p className="break-words whitespace-pre-line">{doc.bill_details}</p></div>
        <div className="overflow-x-auto" role="region" aria-label="Lines" tabIndex={0}>
          <table className="w-full border-collapse text-left [&_td]:border-t [&_td]:border-line [&_td]:py-2.5 [&_td]:pr-4 [&_td]:align-top [&_th]:py-2.5 [&_th]:pr-4 [&_:is(td,th):last-child]:pr-0">
            <thead className="text-soft"><tr><th scope="col">Description</th><th scope="col" className="text-right">Quantity</th><th scope="col" className="text-right">Price</th>{taxed && <th scope="col" className="text-right">Tax</th>}<th scope="col" className="text-right">Amount</th></tr></thead>
            <tbody>
              {lines.map((line) => (
                <tr key={line.id}><td className="min-w-40 break-words">{line.description}</td><td className="text-right tabular-nums">{hundredths(line.quantity)}</td><td className="text-right tabular-nums">{money(line.unit_price)}{line.discount > 0 && line.full_price !== null && <span className="block text-sm text-soft">{`${hundredths(line.discount)}% off ${money(line.full_price)}`}</span>}</td>{taxed && <td className="text-right tabular-nums">{hundredths(line.tax_rate)}%</td>}<td className="text-right tabular-nums">{money(line.net)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <dl data-keep="" className="mt-6 ml-auto max-w-[360px]">
          {taxed && <Row name="Before tax" value={money(doc.net)} />}
          {taxed && taxByRate(lines).filter((group) => group.rate > 0).map((group) => <Row key={group.rate} name={`Tax at ${hundredths(group.rate)}%`} value={money(group.tax)} />)}
          <Row name="Total" value={money(doc.total)} strong />
          {isInvoice && Boolean(doc.credited) && <Row name="Credited" value={`−${money(doc.credited ?? 0)}`} />}
          {isInvoice && Boolean(doc.paid) && <Row name="Paid" value={`−${money(doc.paid ?? 0)}`} />}
          {isInvoice && doc.state !== "void" && Boolean(doc.paid || doc.credited) && ((doc.balance ?? 0) < 0 ? <Row name="To be refunded" value={money(-(doc.balance ?? 0))} strong /> : <Row name="Still to pay" value={money(doc.balance ?? 0)} strong />)}
        </dl>
        {isInvoice && doc.state !== "void" && <Words title="How to pay">{seller.payment_details}</Words>}
        <Words title={doc.kind === "credit" ? "Reason" : "Notes"}>{doc.notes}</Words>
        <Words title="Terms">{doc.terms}</Words>
      </article>
    </>
  );
}
