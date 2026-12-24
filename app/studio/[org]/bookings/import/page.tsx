import Link from "next/link";
import { ImportForm } from "@/components/studio/import-form";
import { ButtonLink, PageHead } from "@/components/studio/ui";
import { MOST_ROWS } from "@/lib/platform/clients/table";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Import bookings" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org, role } = await pageMember((await params).org, "write");
  const base = `/studio/${org.handle}`;
  const link = "font-semibold underline underline-offset-4";
  return (
    <>
      <PageHead title="Import bookings" note={`Up to ${MOST_ROWS} at a time. You see what will be added before anything is saved.`}><ButtonLink look="quiet" href={`${base}/bookings`}>Bookings</ButtonLink></PageHead>
      <p className="mb-4 max-w-[70ch]">Bring in your <Link href={`${base}/models/import`} className={link}>models</Link> and <Link href={`${base}/clients/import`} className={link}>clients</Link> first, so that their names here can be found.</p>
      <details className="mb-6">
        <summary className="min-h-11 cursor-pointer content-center font-semibold">What the file needs</summary>
        <p>{`The first line holds the headings. Only Booking, the name of the job, is needed. These are used too: Status, First day, Last day, Client, Models, Location, Call time, ${can(role, "money") ? "Fee, " : ""}and Private notes. If yours are called something else, you can say which is which after choosing the file.`}</p>
        <p className="mt-3">Status is Enquiry, Confirmed, Done or Cancelled, and empty means Enquiry. Dates look like 2026-04-30 or 30/04/2026. Put commas between models.{can(role, "money") && " A fee needs exactly one model."}</p>
        <p className="mt-3">Nobody is told about bookings that are added this way.</p>
      </details>
      <ImportForm org={org.handle} part="bookings" noun="booking" detail="Dates" also="Models" />
    </>
  );
}
