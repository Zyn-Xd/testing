import type { Metadata } from "next";
import { ImportForm } from "@/components/studio/import-form";
import { PageHead } from "@/components/studio/ui";
import { MOST_ROWS } from "@/lib/platform/clients/table";
import { clientTypes } from "@/lib/platform/clients/types";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Import clients" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "write");
  return (
    <>
      <PageHead title="Import clients" note={`Up to ${MOST_ROWS} at a time. You see what will be added before anything is saved.`} />
      <details className="mb-6">
        <summary className="min-h-11 content-center font-semibold">What the file needs</summary>
        <p>The first line holds the headings. Only Name is needed. These are used too: Type, Email, Phone, Website, Tags, Source, Notes, Main contact, Contact job, Contact email, Contact phone, Billing address, Tax number, Payment terms (days) and Status.</p>
        <p className="mt-3">Type is one of: {Object.values(clientTypes).join(", ")}. Put commas between tags.</p>
      </details>
      <ImportForm org={org.handle} part="clients" noun="client" detail="Type" />
    </>
  );
}
