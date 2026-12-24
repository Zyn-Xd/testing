import type { Metadata } from "next";
import { StatementPaper } from "@/components/studio/money/statement";
import { PrintButton } from "@/components/studio/print-button";
import { ButtonLink, PageHead } from "@/components/studio/ui";
import { pageClientMoney } from "@/lib/platform/client-area/visit";
import { billingOf } from "@/lib/platform/clients/queries";
import { clientStatements, statementDays } from "@/lib/platform/money/client-statement";
import { getSettings, sellerFrom } from "@/lib/platform/money/settings";

export const metadata: Metadata = { title: "Statement" };
type Props = { params: Promise<{ client: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const { org_id, client_id, name, org, today } = await pageClientMoney((await params).client);
  const query = await searchParams;
  const { from, to } = statementDays(query.from, query.to, today);
  const [statements, billing, settings] = await Promise.all([clientStatements(org_id, client_id, from, to), billingOf(org_id, client_id), getSettings(org_id)]);
  const papers = `/client/${client_id}/papers`;
  return (
    <>
      <PageHead title="Statement" note={`What ${org} has invoiced, and what has been paid`}>
        <ButtonLink look="quiet" href={papers}>All papers</ButtonLink>
        <ButtonLink look="quiet" href={`/api/studio/as/${client_id}/statement?from=${from}&to=${to}`} download>Spreadsheet</ButtonLink>
        <PrintButton quiet small />
      </PageHead>
      <StatementPaper statements={statements} seller={sellerFrom({ name: org }, settings)} name={name} address={billing?.address ?? ""} from={from} to={to} today={today} papers={papers} />
    </>
  );
}
