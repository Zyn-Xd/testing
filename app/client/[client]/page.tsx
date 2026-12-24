import Link from "next/link";
import { BookingLines } from "@/components/client/bookings";
import { ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { clientBookings } from "@/lib/platform/client-area/bookings";
import { clientPackages } from "@/lib/platform/client-area/packages";
import { pageClient } from "@/lib/platform/client-area/visit";

const SOME = 6;

export default async function Page({ params }: { params: Promise<{ client: string }> }) {
  const visit = await pageClient((await params).client);
  const base = `/client/${visit.client_id}`;
  const [bookings, packages] = await Promise.all([clientBookings(visit, "next", SOME), clientPackages(visit)]);
  const waiting = packages.filter((one) => one.answered < one.models).map((one) => ({ id: one.id, path: `models/${one.id}`, what: one.title, note: one.answered ? `${one.answered} of ${one.models} answered` : one.models === 1 ? "1 model to look at" : `${one.models} models to look at` }));
  return (
    <>
      <PageHead title={`Hello, ${visit.user.name.split(" ")[0]}`} note={shortDay(visit.today)} />
      <div className="grid gap-5">
        <Card title={waiting.length ? `Waiting for you (${waiting.length})` : "Waiting for you"}>
          {waiting.length ? (
            <ul className="grid gap-3">{waiting.map((one) => <li key={one.id} className="flex flex-wrap items-baseline justify-between gap-x-4"><Link href={`${base}/${one.path}`} className="font-semibold wrap-anywhere underline underline-offset-4">{one.what}</Link><span className="text-soft">{one.note}</span></li>)}</ul>
          ) : <p className="text-soft">Nothing at the moment.</p>}
        </Card>
        <Card title="Coming up">
          {bookings.length ? <><BookingLines base={base} bookings={bookings} /><div className="mt-4"><ButtonLink href={`${base}/bookings`} look="quiet" small>All bookings</ButtonLink></div></> : <p className="text-soft">Nothing booked. Options and confirmed bookings show here.</p>}
        </Card>
      </div>
    </>
  );
}
