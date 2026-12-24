import Link from "next/link";
import { AskLines } from "@/components/client/asks";
import { BookingLines } from "@/components/client/bookings";
import { ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { ownAsks } from "@/lib/platform/client-area/asks";
import { clientBookings } from "@/lib/platform/client-area/bookings";
import { clientPackages } from "@/lib/platform/client-area/packages";
import { clientContracts, clientPapers, toDealWith } from "@/lib/platform/client-area/papers";
import { pageClient } from "@/lib/platform/client-area/visit";
import { ownTalks, partyOf } from "@/lib/platform/talks/own";
import { moneyText } from "@/lib/platform/money";
import { numberText } from "@/lib/platform/money/sums";
import { kindNames } from "@/lib/platform/money/types";

const SOME = 6;
/** How long an answer stays on the first page. */
const FRESH = 14 * 86_400_000;

export default async function Page({ params }: { params: Promise<{ client: string }> }) {
  const visit = await pageClient((await params).client);
  const base = `/client/${visit.client_id}`;
  const [bookings, packages, papers, contracts, asks, talks] = await Promise.all([clientBookings(visit, "next", SOME), clientPackages(visit), visit.money ? clientPapers(visit) : [], clientContracts(visit), ownAsks(visit), ownTalks(partyOf(visit))]);
  const answered = asks.filter((one) => one.answered_at && one.answered_at > Date.now() - FRESH);
  const waiting = [
    ...talks.filter((one) => one.unread).map((one) => ({ id: one.id, path: `messages/${one.id}`, what: one.subject, note: "new message" })),
    ...packages.filter((one) => one.answered < one.models).map((one) => ({ id: one.id, path: `models/${one.id}`, what: one.title, note: one.answered ? `${one.answered} of ${one.models} answered` : one.models === 1 ? "1 model to look at" : `${one.models} models to look at` })),
    ...contracts.filter((one) => one.mine === "waiting" && one.status !== "cancelled" && one.status !== "declined").map((one) => ({ id: one.id, path: `papers/contracts/${one.id}`, what: one.title, note: `to sign by ${shortDay(one.sign_by)}` })),
    ...toDealWith(papers, visit.today).map((one) => ({ id: one.id, path: `papers/${one.id}`, what: `${kindNames[one.kind]} ${numberText(one.kind, one.number)}`, note: [moneyText(one.balance || one.total, one.currency), one.due_on && (one.kind === "quote" ? `open until ${shortDay(one.due_on)}` : `${one.due_on < visit.today ? "was due" : "pay by"} ${shortDay(one.due_on)}`)].filter(Boolean).join(", ") })),
  ];
  return (
    <>
      <PageHead title={`Hello, ${visit.user.name.split(" ")[0]}`} note={shortDay(visit.today)}><ButtonLink href={`${base}/requests`}>Ask for a booking</ButtonLink></PageHead>
      <div className="grid gap-5">
        <Card title={waiting.length ? `Waiting for you (${waiting.length})` : "Waiting for you"}>
          {waiting.length ? (
            <ul className="grid gap-3">{waiting.map((one) => <li key={one.id} className="flex flex-wrap items-baseline justify-between gap-x-4"><Link href={`${base}/${one.path}`} className="font-semibold wrap-anywhere underline underline-offset-4">{one.what}</Link><span className="text-soft">{one.note}</span></li>)}</ul>
          ) : <p className="text-soft">Nothing at the moment.</p>}
        </Card>
        {answered.length > 0 && <Card title="Answers to what you asked"><AskLines client={visit.client_id} org={visit.org} asks={answered} /></Card>}
        <Card title="Coming up">
          {bookings.length ? <><BookingLines base={base} bookings={bookings} /><div className="mt-4"><ButtonLink href={`${base}/bookings`} look="quiet" small>All bookings</ButtonLink></div></> : <p className="text-soft">Nothing booked. Options and confirmed bookings show here.</p>}
        </Card>
      </div>
    </>
  );
}
