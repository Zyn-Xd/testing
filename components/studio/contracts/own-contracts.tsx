import Link from "next/link";
import { shortDay } from "@/lib/platform/bookings/days";
import type { OwnContract, ownContract } from "@/lib/platform/contracts/own";
import { PrintButton } from "../print-button";
import { Badge, ButtonLink, Card, PageHead } from "../ui";
import { FinalCopy } from "./final-copy";

function State({ status, mine }: OwnContract) {
  if (status === "completed") return <Badge tone="good">Signed by everyone</Badge>;
  if (status === "declined" || status === "cancelled") return <Badge>{status === "declined" ? "Declined" : "Cancelled"}</Badge>;
  return mine === "waiting" ? <Badge tone="warn">Waiting for you to sign</Badge> : <Badge>Waiting for the others</Badge>;
}

/** The contracts someone was asked to sign, in their own account. `base` is where each one opens. */
export const OwnContracts = ({ base, org, contracts }: { base: string; org: string; contracts: OwnContract[] }) => (
  <Card title="Contracts">
    <ul>
      {contracts.map((c) => <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-3 first:border-0 first:pt-0"><Link href={`${base}/${c.id}`} className="font-semibold wrap-anywhere underline underline-offset-4">{c.title}</Link><State {...c} />{c.status === "completed" && c.ends_on && <span className="text-soft">until {shortDay(c.ends_on)}</span>}{c.status === "sent" && c.mine === "waiting" && <span className="w-full text-soft">Sign by {shortDay(c.sign_by)}, with the private link {org} sent you. If you’ve lost it, ask them for a new one.</span>}</li>)}
    </ul>
  </Card>
);

export const OwnContractPage = ({ doc, org, timezone, back }: { doc: NonNullable<Awaited<ReturnType<typeof ownContract>>>; org: string; timezone: string; back: string }) => (
  <>
    <div data-no-print><PageHead title={doc.title}><PrintButton quiet /><ButtonLink href={back} look="quiet">Back</ButtonLink></PageHead></div>
    <Card><FinalCopy text={doc.frozen} fingerprint={doc.fingerprint} orgName={org} timezone={timezone} sentAt={doc.sent_at} signBy={doc.sign_by} completedAt={doc.completed_at} outcome={doc.status} signers={doc.signers} /></Card>
  </>
);
