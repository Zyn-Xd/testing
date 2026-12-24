import type { Metadata } from "next";
import { BookingLines } from "@/components/client/bookings";
import { Card, PageHead } from "@/components/studio/ui";
import { clientBookings } from "@/lib/platform/client-area/bookings";
import { pageClient } from "@/lib/platform/client-area/visit";

export const metadata: Metadata = { title: "Bookings" };

export default async function Page({ params }: { params: Promise<{ client: string }> }) {
  const visit = await pageClient((await params).client);
  const base = `/client/${visit.client_id}`;
  const [next, past] = await Promise.all([clientBookings(visit, "next"), clientBookings(visit, "past")]);
  return (
    <>
      <PageHead title="Bookings" note={`Your bookings with ${visit.org}`} />
      <div className="grid gap-5">
        <Card title="Coming up">{next.length ? <BookingLines base={base} bookings={next} /> : <p className="text-soft">Nothing booked.</p>}</Card>
        {past.length > 0 && <Card title="Earlier"><BookingLines base={base} bookings={past} /></Card>}
      </div>
    </>
  );
}
