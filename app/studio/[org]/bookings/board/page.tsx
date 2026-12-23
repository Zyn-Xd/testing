import { Board } from "@/components/studio/bookings/board";
import { Views } from "@/components/studio/bookings/views";
import { ButtonLink, Empty, PageHead } from "@/components/studio/ui";
import { boardBookings } from "@/lib/platform/bookings/queries";
import { peopleOn } from "@/lib/platform/models/faces";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const member = await pageMember((await params).org);
  const { bookings, full } = await boardBookings(member);
  const people = await peopleOn(member.org, bookings.map((b) => b.id));
  const base = `/studio/${member.org.handle}/bookings`;
  const canWrite = can(member.role, "write");
  return (
    <>
      <PageHead title="Bookings" note="The 30 latest done and cancelled bookings are here. The list has them all.">{canWrite && <ButtonLink look="red" href={`${base}/new`}>Add a booking</ButtonLink>}</PageHead>
      <Views base={base} now="Board" />
      {full && <p className="mb-4 font-semibold">Only the soonest 200 open bookings fit here. Use the list to find the others.</p>}
      {bookings.length ? <Board handle={member.org.handle} bookings={bookings} people={people} canWrite={canWrite} /> : <Empty>No bookings yet. They’ll show here by status once you add one.</Empty>}
    </>
  );
}
