import Link from "next/link";
import { Badge } from "@/components/studio/ui";
import { datesText } from "@/lib/platform/bookings/days";
import type { ClientBooking } from "@/lib/platform/client-area/bookings";
import type { JobStatus } from "@/lib/platform/types";

/** What each status means to a client. An enquiry never shows. */
export const statusWords: Record<JobStatus, string> = { enquiry: "Asked about", option: "On hold for you", confirmed: "Confirmed", done: "Done", cancelled: "Cancelled" };
export const statusTones = { enquiry: "plain", option: "warn", confirmed: "good", done: "plain", cancelled: "bad" } as const;

export const BookingLines = ({ base, bookings }: { base: string; bookings: ClientBooking[] }) => (
  <ul>
    {bookings.map((b) => (
      <li key={b.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-3 first:border-0 first:pt-0">
        <span className="min-w-0 flex-1 basis-[240px]">
          <Link href={`${base}/bookings/${b.id}`} className="font-semibold wrap-anywhere underline underline-offset-4">{b.title}</Link>
          <span className="block text-sm wrap-anywhere text-soft">{[b.starts_on ? datesText(b.starts_on, b.ends_on) : "Dates to be agreed", b.location, b.models].filter(Boolean).join(", ")}</span>
        </span>
        <Badge tone={statusTones[b.status]}>{statusWords[b.status]}</Badge>
      </li>
    ))}
  </ul>
);
