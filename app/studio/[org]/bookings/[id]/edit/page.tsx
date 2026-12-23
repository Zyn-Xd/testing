import { BookingForm } from "@/components/studio/bookings/booking-form";
import { PageHead } from "@/components/studio/ui";
import { orMissing } from "@/lib/platform/bookings/missing";
import { bookingFields, editable } from "@/lib/platform/bookings/queries";
import { listCore } from "@/lib/platform/core";
import { markOf } from "@/lib/platform/seen";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Edit booking" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const { org } = await pageMember(handle, "write");
  const [{ job, fields }, clients] = await Promise.all([orMissing(bookingFields(org.id, id)), listCore("clients", org.id)]);
  const choices = clients.filter((c) => c.status === "active" || c.id === job.client_id).map((c) => ({ value: c.id, name: c.name }));
  return (
    <>
      <PageHead title="Edit booking" note={job.title} />
      <BookingForm handle={org.handle} id={job.id} seen={await markOf(editable(fields))} start={fields} clients={choices} />
    </>
  );
}
