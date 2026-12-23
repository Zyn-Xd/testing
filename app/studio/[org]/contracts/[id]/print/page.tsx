import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FinalCopy } from "@/components/studio/contracts/final-copy";
import { TextLink } from "@/components/studio/contracts/parts";
import { PrintButton } from "@/components/studio/contracts/print-button";
import { PageHead, Problem } from "@/components/studio/ui";
import { getDocument, isUnchanged } from "@/lib/platform/contracts/documents";
import { found } from "@/lib/platform/contracts/page";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Contract copy" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org, id } = await params;
  const member = await pageMember(org);
  const doc = await found(getDocument(member, id));
  if (doc.frozen === null || doc.fingerprint === null || doc.sentAt === null || doc.signBy === null) notFound();
  return (
    <>
      <TextLink href={`/studio/${member.org.handle}/contracts/${id}`}>Back to the contract</TextLink>
      <PageHead title="Final copy"><PrintButton /></PageHead>
      {!(await isUnchanged(doc))
        ? <Problem>The text no longer matches its fingerprint, so there is no copy to print.</Problem>
        : (
          <>
            {doc.status !== "completed" && <p className="mb-6 font-semibold">{doc.status === "sent" ? "Not everyone has signed this yet." : `This contract was ${doc.status}.`}</p>}
            <FinalCopy text={doc.frozen} fingerprint={doc.fingerprint} orgName={member.org.name} timezone={member.org.timezone} sentAt={doc.sentAt} signBy={doc.signBy} completedAt={doc.completedAt} outcome={doc.status} signers={doc.signers} />
          </>
        )}
    </>
  );
}
