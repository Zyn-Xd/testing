import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { StatementPaper } from "@/components/studio/money/statement";
import { PrintButton } from "@/components/studio/print-button";
import { ButtonLink, PageHead } from "@/components/studio/ui";
import { billingOf, findClient } from "@/lib/platform/clients/queries";
import { clientStatements, statementDays } from "@/lib/platform/money/client-statement";
import { getSettings, sellerFrom, todayFor } from "@/lib/platform/money/settings";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Client statement" };
type Props = { params: Promise<{ org: string; client: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const { org: handle, client: id } = await params;
  const { org } = await pageMember(handle, "money");
  const base = `/studio/${org.handle}/clients`;
  const client = await findClient(org.id, id);
  if (!client) notFound();
  if (client.into_id) redirect(`${base}/${client.into_id}/statement`);
  const today = todayFor(org);
  const query = await searchParams;
  const { from, to } = statementDays(query.from, query.to, today);
  const [statements, billing, settings] = await Promise.all([clientStatements(org.id, id, from, to), billingOf(org.id, id), getSettings(org.id)]);
  return (
    <>
      <PageHead title="Statement" note={client.name}>
        <ButtonLink look="quiet" href={`${base}/${id}`}>Back to the client</ButtonLink>
        <ButtonLink look="quiet" href={`/api/studio/${org.handle}/clients/${id}/statement?from=${from}&to=${to}`} download>Spreadsheet</ButtonLink>
        <PrintButton quiet small />
      </PageHead>
      <StatementPaper statements={statements} seller={sellerFrom(org, settings)} name={client.name} address={billing?.address ?? ""} from={from} to={to} today={today} papers={`/studio/${org.handle}/money/documents`} />
    </>
  );
}
