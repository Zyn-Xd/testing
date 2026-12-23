import { BookingForm } from "@/components/studio/bookings/booking-form";
import { PageHead } from "@/components/studio/ui";
import { isDay } from "@/lib/format";
import { listCore } from "@/lib/platform/core";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Add a booking" };

type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const { org } = await pageMember((await params).org, "write");
  const { day, client } = await searchParams;
  const clients = (await listCore("clients", org.id)).filter((c) => c.status === "active").map((c) => ({ value: c.id, name: c.name }));
  return (
    <>
      <PageHead title="Add a booking" note="It starts as an enquiry. You add the models next." />
      <BookingForm handle={org.handle} clients={clients} start={{ starts_on: isDay(day) ? day : null, client_id: typeof client === "string" ? client : null }} />
    </>
  );
}
