import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OwnContractPage } from "@/components/studio/contracts/own-contracts";
import { pageClient } from "@/lib/platform/client-area/visit";
import { ownContract } from "@/lib/platform/contracts/own";

export const metadata: Metadata = { title: "Contract" };

export default async function Page({ params }: { params: Promise<{ client: string; contract: string }> }) {
  const { client, contract } = await params;
  const visit = await pageClient(client);
  const doc = await ownContract({ about: "client", orgId: visit.org_id, recordId: visit.client_id, userId: visit.user.id }, contract);
  if (!doc) notFound();
  return <OwnContractPage doc={doc} org={visit.org} timezone={visit.timezone} back={`/client/${client}/papers`} />;
}
