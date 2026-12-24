import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OwnContractPage } from "@/components/studio/contracts/own-contracts";
import { ownContract } from "@/lib/platform/contracts/own";
import { pageModel } from "@/lib/platform/me/visit";

export const metadata: Metadata = { title: "Contract" };

export default async function Page({ params }: { params: Promise<{ model: string; contract: string }> }) {
  const { model, contract } = await params;
  const visit = await pageModel(model);
  const doc = await ownContract({ about: "model", orgId: visit.org_id, recordId: visit.model_id, userId: visit.user.id }, contract);
  if (!doc) notFound();
  return <OwnContractPage doc={doc} org={visit.org} timezone={visit.timezone} back={`/me/${model}/files`} />;
}
