import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CallSheet } from "@/components/studio/bookings/call-sheet";
import { PrintButton } from "@/components/studio/print-button";
import { ButtonLink } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { clientBooking } from "@/lib/platform/client-area/bookings";
import { pageClient } from "@/lib/platform/client-area/visit";

export const metadata: Metadata = { title: "Booking" };

export default async function Page({ params }: { params: Promise<{ client: string; id: string }> }) {
  const { client, id } = await params;
  const visit = await pageClient(client);
  const booking = await clientBooking(visit, id);
  if (!booking) notFound();
  return (
    <>
      <div data-no-print className="mb-5 flex flex-wrap gap-2.5">
        <ButtonLink href={`/client/${client}/bookings`} look="quiet">All bookings</ButtonLink>
        {booking.starts_on && booking.status !== "cancelled" && <ButtonLink href={`/api/studio/as/${client}/bookings/${id}`} look="quiet" icon="calendar">Add to your calendar</ButtonLink>}
        <PrintButton quiet />
      </div>
      {booking.status === "option" && booking.option_until && booking.option_until >= visit.today && <p className="mb-5 font-semibold">{`${visit.org} is holding this for you until ${shortDay(booking.option_until)}.`}</p>}
      <CallSheet sheet={booking} />
    </>
  );
}
