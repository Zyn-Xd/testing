import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AskLines } from "@/components/client/asks";
import { CallSheet } from "@/components/studio/bookings/call-sheet";
import { PrintButton } from "@/components/studio/print-button";
import { Press } from "@/components/studio/save-form";
import { ButtonLink, Card } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { askAbout } from "@/lib/platform/client-area/asks";
import { clientBooking } from "@/lib/platform/client-area/bookings";
import { pageClient } from "@/lib/platform/client-area/visit";

export const metadata: Metadata = { title: "Booking" };

export default async function Page({ params }: { params: Promise<{ client: string; id: string }> }) {
  const { client, id } = await params;
  const visit = await pageClient(client);
  const booking = await clientBooking(visit, id);
  if (!booking) notFound();
  const asked = booking.status === "option" ? await askAbout(visit, id) : null;
  return (
    <>
      <div data-no-print className="mb-5 flex flex-wrap gap-2.5">
        <ButtonLink href={`/client/${client}/bookings`} look="quiet">All bookings</ButtonLink>
        {booking.starts_on && booking.status !== "cancelled" && <ButtonLink href={`/api/studio/as/${client}/bookings/${id}`} look="quiet" icon="calendar">Add to your calendar</ButtonLink>}
        <PrintButton quiet />
      </div>
      {booking.status === "option" && (
        <Card title="On hold for you" className="mb-5">
          {booking.option_until && <p className="mb-2">{booking.option_until >= visit.today ? `${visit.org} is holding this until ${shortDay(booking.option_until)}.` : `The hold ended on ${shortDay(booking.option_until)}. Ask soon if you still want it.`}</p>}
          {asked && asked.state !== "closed" && <AskLines client={client} org={visit.org} asks={[asked]} />}
          {asked?.state !== "waiting" && (
            <div className="flex flex-wrap gap-x-5">
              <Press path={`as/${client}/asks`} method="POST" body={{ kind: "confirm", job_id: id }} ask={`Ask ${visit.org} to confirm this booking?`}>Ask to confirm</Press>
              <Press path={`as/${client}/asks`} method="POST" body={{ kind: "release", job_id: id }} ask={`Tell ${visit.org} you don’t need these dates?`}>We don’t need it</Press>
            </div>
          )}
        </Card>
      )}
      <CallSheet sheet={booking} />
    </>
  );
}
