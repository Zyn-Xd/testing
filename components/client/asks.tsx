import Link from "next/link";
import { Press } from "@/components/studio/save-form";
import { Badge } from "@/components/studio/ui";
import { datesText } from "@/lib/platform/bookings/days";
import { askKinds, askTones, ownAskStates } from "@/lib/platform/client-area/ask-words";
import type { OwnAsk } from "@/lib/platform/client-area/asks";

/** What a client asked, with the answer. `client` is the id in the address. */
export const AskLines = ({ client, org, asks }: { client: string; org: string; asks: OwnAsk[] }) => (
  <ul>
    {asks.map((one) => (
      <li key={one.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-3 first:border-0 first:pt-0">
        <span className="min-w-0 flex-1 basis-[240px]">
          {one.kind !== "booking" && one.job_id ? <Link href={`/client/${client}/bookings/${one.job_id}`} className="font-semibold wrap-anywhere underline underline-offset-4">{one.title}</Link> : <b className="font-semibold wrap-anywhere">{one.title}</b>}
          <span className="block text-sm wrap-anywhere text-soft">{[askKinds[one.kind], datesText(one.starts_on, one.ends_on), one.place, one.budget && `budget ${one.budget}`, `asked by ${one.asked_by}`].filter(Boolean).join(", ")}</span>
          {one.details && <span className="block text-sm whitespace-pre-line wrap-anywhere">{one.details}</span>}
          {one.reply && <span className="block wrap-anywhere">{`${org} said: ${one.reply}`}</span>}
          {one.kind === "booking" && one.state === "agreed" && <span className="block text-soft">{`${org} is working on it. It shows under Bookings once dates are held.`}</span>}
        </span>
        {one.kind === "booking" && one.state === "agreed" ? <Badge>Being arranged</Badge> : <Badge tone={askTones[one.state]}>{ownAskStates[one.state]}</Badge>}
        {one.state === "waiting" && <Press path={`as/${client}/asks/${one.id}`} ask={`Take back “${one.title}”?`} about={one.title}>Take back</Press>}
      </li>
    ))}
  </ul>
);
