import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FinalCopy } from "@/components/studio/contracts/final-copy";
import { PrintButton } from "@/components/studio/print-button";
import { ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { ownContract } from "@/lib/platform/me/files";
import { pageModel } from "@/lib/platform/me/visit";

export const metadata: Metadata = { title: "Contract" };

export default async function Page({ params }: { params: Promise<{ model: string; contract: string }> }) {
  const { model, contract } = await params;
  const visit = await pageModel(model);
  const doc = await ownContract(visit, contract);
  if (!doc) notFound();
  return (
    <>
      <div data-no-print><PageHead title={doc.title}><PrintButton quiet /><ButtonLink href={`/me/${visit.model_id}/files`} look="quiet">All files</ButtonLink></PageHead></div>
      <Card><FinalCopy text={doc.frozen} fingerprint={doc.fingerprint} orgName={visit.org} timezone={visit.timezone} sentAt={doc.sent_at} signBy={doc.sign_by} completedAt={doc.completed_at} outcome={doc.status} signers={doc.signers} /></Card>
    </>
  );
}
