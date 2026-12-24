import Link from "next/link";
import { Badge } from "@/components/studio/ui";
import { datesText } from "@/lib/platform/bookings/days";
import { type Entry, entryNames } from "@/lib/platform/me/agenda";

export const entryTones = { job: "good", option: "warn", casting: "plain", appointment: "plain", test: "plain", stay: "plain", travel: "plain", unavailable: "bad" } as const satisfies Record<Entry["kind"], string>;

/** One line of a diary, linked to its details on the Work page, or to earlier work once it is over. */
export const EntryLine = ({ entry, base, today = "" }: { entry: Entry; base: string; today?: string }) => (
  <li className="grid gap-x-5 sm:grid-cols-[210px_1fr]">
    <span className="font-semibold">{datesText(entry.from, entry.to)}{entry.time && `, ${entry.time}`}</span>
    <span className="flex flex-wrap items-center gap-x-3 wrap-anywhere"><Link href={entry.to >= today ? `${base}/work#${entry.at}` : `${base}/work/past`} className="font-semibold underline underline-offset-4">{entry.title}</Link><Badge tone={entryTones[entry.kind]}>{entryNames[entry.kind]}</Badge>{entry.place && <span className="w-full whitespace-pre-line text-soft">{entry.place}</span>}</span>
  </li>
);
