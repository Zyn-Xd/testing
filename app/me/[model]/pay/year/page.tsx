import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { YearPaper } from "@/components/studio/money/year-paper";
import { PrintButton } from "@/components/studio/print-button";
import { ButtonLink, PageHead } from "@/components/studio/ui";
import { getAccess } from "@/lib/platform/me/access";
import { pageModel } from "@/lib/platform/me/visit";
import { chosenYear, yearStatement } from "@/lib/platform/money/year";

export const metadata: Metadata = { title: "Year statement" };

export default async function Page({ params, searchParams }: { params: Promise<{ model: string }>; searchParams: Promise<{ kind?: string; year?: string }> }) {
  const visit = await pageModel((await params).model);
  if (!(await getAccess(visit.org_id)).pay) notFound();
  const query = await searchParams;
  const chosen = chosenYear(query.kind, query.year, visit.today);
  return (
    <>
      <PageHead title="Year statement"><ButtonLink href={`/me/${visit.model_id}/pay`} look="quiet" small>Back</ButtonLink><PrintButton quiet small /></PageHead>
      <YearPaper own {...chosen} statement={await yearStatement(visit.org_id, visit.model_id, chosen.kind, chosen.year)} model={visit.name} from={visit.org} currency={visit.currency} />
    </>
  );
}
