import type { Metadata } from "next";
import { ImportForm } from "@/components/studio/import-form";
import { PageHead } from "@/components/studio/ui";
import { MOST_ROWS } from "@/lib/platform/clients/table";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Import models" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "write");
  return (
    <>
      <PageHead title="Import models" note={`Up to ${MOST_ROWS} at a time. You see what will be added before anything is saved.`} />
      <details className="mb-6">
        <summary className="min-h-11 content-center font-semibold">What the file needs</summary>
        <p>The first line holds the headings. Only Name is needed. These are used too: Status, Email, Phone, Pronouns, Date of birth, City, Languages, Tags, Skills, Notes, Height, Chest or bust, Waist, Hips, Inseam, Shoe (EU), Hair, Eyes and Measured on.</p>
        <p className="mt-3">Sizes are in centimetres. Dates look like 2001-04-30 or 30/04/2001. Put commas between tags and between skills. Photos are added on each model’s page.</p>
      </details>
      <ImportForm org={org.handle} part="models" noun="model" detail="City" />
    </>
  );
}
