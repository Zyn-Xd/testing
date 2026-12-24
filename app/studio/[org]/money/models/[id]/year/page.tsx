import { notFound } from "next/navigation";
import { YearPaper } from "@/components/studio/money/year-paper";
import { PrintButton } from "@/components/studio/print-button";
import { ButtonLink, PageHead } from "@/components/studio/ui";
import { getCore } from "@/lib/platform/core";
import { getSettings, sellerFrom, todayFor } from "@/lib/platform/money/settings";
import { chosenYear, yearStatement } from "@/lib/platform/money/year";
import { pageMember } from "@/lib/platform/session";
import { Refuse } from "@/lib/server/http";

export const metadata = { title: "Year statement" };

export default async function Page({ params, searchParams }: { params: Promise<{ org: string; id: string }>; searchParams: Promise<{ kind?: string; year?: string }> }) {
  const { org: handle, id } = await params;
  const { org } = await pageMember(handle, "money");
  const model = await getCore("models", org.id, id).catch((error) => (error instanceof Refuse ? notFound() : Promise.reject(error)));
  const query = await searchParams;
  const chosen = chosenYear(query.kind, query.year, todayFor(org));
  const [statement, settings] = await Promise.all([yearStatement(org.id, model.id, chosen.kind, chosen.year), getSettings(org.id)]);
  const seller = sellerFrom(org, settings);
  return (
    <>
      <PageHead title="Year statement" note={model.name}><ButtonLink href={`/studio/${org.handle}/money/models/${model.id}`} look="quiet" small>Back</ButtonLink><PrintButton quiet small /></PageHead>
      <YearPaper {...chosen} statement={statement} model={model.name} from={seller.name} address={seller.address} currency={org.currency} />
    </>
  );
}
