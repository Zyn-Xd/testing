import { Pages } from "../pages";
import Link from "next/link";
import { dayName } from "@/lib/format";
import { filtersFor, listDocuments } from "@/lib/platform/money/documents";
import { todayFor } from "@/lib/platform/money/settings";
import { numberText } from "@/lib/platform/money/sums";
import { moneyText } from "@/lib/platform/money";
import { pageMember } from "@/lib/platform/session";
import { Button, ButtonLink, Empty, Input, PageHead, Table } from "../ui";
import { linkStyle, pageFrom, StatusBadge } from "./parts";

export type ListArgs = { params: Promise<{ org: string }>; searchParams: Promise<{ show?: string; find?: string; page?: string }> };

/** The list of quotes or of invoices. */
export async function DocumentList({ kind, params, searchParams }: ListArgs & { kind: "quote" | "invoice" }) {
  const { org } = await pageMember((await params).org, "money");
  const { show = "all", find = "", page: asked } = await searchParams;
  const page = pageFrom(asked);
  const word = kind === "quote" ? "quote" : "invoice";
  const base = `/studio/${org.handle}/money`;
  const today = todayFor(org);
  const text = String(find).slice(0, 80).trim();
  const { rows, more } = await listDocuments(org.id, kind, { filter: String(show), find: text, page, today });
  const address = (part: Record<string, string>) => `${base}/${word}s?${new URLSearchParams(part)}`;
  return (
    <>
      <PageHead title={kind === "quote" ? "Quotes" : "Invoices"}>
        <ButtonLink href={`${base}/${word}s/new`} look="red">New {word}</ButtonLink>
      </PageHead>
      <form className="mb-3 flex flex-wrap items-end gap-3">
        <Input label="Find by name, number or reference" name="find" type="search" maxLength={80} defaultValue={text} />
        <input type="hidden" name="show" value={show} />
        <Button type="submit" look="quiet">Find</Button>
      </form>
      <nav aria-label="Show" className="mb-5 flex flex-wrap gap-x-5">
        {Object.keys(filtersFor(kind)).map((name) => <Link key={name} href={address({ show: name, find: text })} aria-current={name === show ? "true" : undefined} className={`${linkStyle} capitalize no-underline aria-[current]:underline`}>{name === "sent" ? "issued" : name}</Link>)}
      </nav>
      {rows.length ? (
        <Table label={kind === "quote" ? "Quotes" : "Invoices"} head={["Number", "For", "Status", kind === "quote" ? "Open until" : "Pay by", "Total", ...(kind === "invoice" ? ["Still owed"] : [])]}>
          {rows.map((doc) => (
            <tr key={doc.id}>
              <td><Link href={`${base}/documents/${doc.id}`} className="font-semibold whitespace-nowrap underline underline-offset-4">{numberText(doc.kind, doc.number)}</Link></td>
              <td className="break-words">{doc.bill_name || "No client yet"}</td>
              <td className="whitespace-nowrap"><StatusBadge doc={doc} today={today} /></td>
              <td className="whitespace-nowrap">{doc.due_on ? dayName(doc.due_on, "en", "short") : ""}</td>
              <td className="tabular-nums">{moneyText(doc.total, doc.currency)}</td>
              {kind === "invoice" && <td className="tabular-nums">{doc.state === "issued" ? moneyText(Math.max(doc.balance ?? 0, 0), doc.currency) : ""}</td>}
            </tr>
          ))}
        </Table>
      ) : <Empty>{text || show !== "all" || page > 1 ? <p>Nothing matches. <a href={`${base}/${word}s`} className="font-semibold underline">Show all</a></p> : <p>No {word}s yet. Start with “New {word}”.</p>}</Empty>}
      <Pages page={page} more={more} to={(n) => address({ show, find: text, page: String(n) })} />
    </>
  );
}
