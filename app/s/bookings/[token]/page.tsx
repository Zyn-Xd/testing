import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CallSheet } from "@/components/studio/bookings/call-sheet";
import { PrintButton } from "@/components/studio/bookings/print-button";
import { ButtonLink } from "@/components/studio/ui";
import { sheetForToken } from "@/lib/platform/bookings/queries";

export const dynamic = "force-dynamic";
// No referrer, so the address of this private page isn't passed on by a link.
export const metadata: Metadata = { title: "Call sheet", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const sheet = await sheetForToken(token);
  if (!sheet) notFound();
  return (
    <main className="mx-auto max-w-[860px] px-[max(4vw,18px)] py-10">
      <div className="mb-6 flex flex-wrap gap-2.5"><PrintButton />{sheet.starts_on && <ButtonLink look="quiet" icon="calendar" href={`/api/s/bookings/${token}`}>Add to your calendar</ButtonLink>}</div>
      <CallSheet sheet={sheet} />
    </main>
  );
}
