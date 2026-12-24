import type { Metadata } from "next";
import { BankCard } from "@/components/studio/money/bank-card";
import { PageHead } from "@/components/studio/ui";
import { maskedBank } from "@/lib/platform/money/bank";
import { pageModel } from "@/lib/platform/me/visit";

export const metadata: Metadata = { title: "Bank details" };

export default async function Page({ params }: { params: Promise<{ model: string }> }) {
  const visit = await pageModel((await params).model);
  return (
    <>
      <PageHead title="Bank details" note={`Where ${visit.org} pays you.`} />
      <BankCard own name={visit.name} bank={await maskedBank(visit.org_id, visit.model_id)} path={`me/${visit.model_id}/bank`} now={Date.now()} />
      <p className="text-soft">If these change and it wasn’t you, tell {visit.org} straight away and change your password.</p>
    </>
  );
}
