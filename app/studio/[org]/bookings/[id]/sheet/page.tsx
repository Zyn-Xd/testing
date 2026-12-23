import { CallSheet } from "@/components/studio/bookings/call-sheet";
import { PrintButton } from "@/components/studio/print-button";
import { ButtonLink } from "@/components/studio/ui";
import { orMissing } from "@/lib/platform/bookings/missing";
import { loadSheet } from "@/lib/platform/bookings/queries";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Call sheet" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const { org } = await pageMember(handle);
  const sheet = await orMissing(loadSheet(org.id, id));
  return (
    <>
      <div className="mb-6 flex flex-wrap gap-2.5"><PrintButton /><ButtonLink look="quiet" href={`/studio/${org.handle}/bookings/${sheet.id}`}>Back to the booking</ButtonLink></div>
      <CallSheet sheet={sheet} />
    </>
  );
}
