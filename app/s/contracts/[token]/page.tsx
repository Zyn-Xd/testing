import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ContractText } from "@/components/studio/contracts/contract-text";
import { FinalCopy } from "@/components/studio/contracts/final-copy";
import { PrintButton } from "@/components/studio/contracts/print-button";
import { NoteOpened, SigningForm } from "@/components/studio/contracts/signing-form";
import { Card } from "@/components/studio/ui";
import { dayText } from "@/lib/platform/contracts/dates";
import { getSigning, type State } from "@/lib/platform/contracts/signing";

export const dynamic = "force-dynamic";
// The address is the key to the contract, so it isn't passed on to any other site or search engine.
export const metadata: Metadata = { title: "Contract to sign", robots: { index: false, follow: false }, referrer: "no-referrer" };

const closed: Partial<Record<State, [string, string]>> = {
  refused: ["This contract was declined", "It can’t be signed any more. If you think that’s a mistake, ask the person who sent it."],
  cancelled: ["This contract was cancelled", "There is nothing to sign. Ask the person who sent it if you have questions."],
  late: ["The time to sign has passed", "Ask the person who sent it for more time. Your link will work again once they change the date."],
  changed: ["This contract can’t be signed", "Its text no longer matches what was sent. Please tell the person who sent it."],
};

export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const signing = await getSigning(token);
  if (!signing) notFound();
  const { state, orgName, frozen } = signing;
  const frame = (title: string, note: string, children?: ReactNode) => (
    <main className="mx-auto max-w-[860px] px-[max(4vw,18px)] py-10">
      <header className="mb-8"><p className="text-soft">From {orgName}, for {signing.name}</p><h1 className="mt-2 text-[42px] sm:text-5xl">{title}</h1><p className="mt-3">{note}</p></header>
      {children}
    </main>
  );
  const stop = closed[state];
  if (stop || frozen === null) return frame(...(stop ?? closed.changed as [string, string]));
  if (state === "signed") {
    return frame("You have signed", signing.completedAt ? "Everyone has signed. Keep a copy: this link stops working in a while." : "Thank you. Others still need to sign. Keep a copy: this link stops working in a while.", (
      <><div data-no-print className="mb-8"><PrintButton /></div><FinalCopy text={frozen} fingerprint={signing.fingerprint} orgName={orgName} timezone={signing.timezone} sentAt={signing.sentAt} signBy={signing.signBy} completedAt={signing.completedAt} outcome={signing.completedAt ? "completed" : "sent"} signers={signing.signers} /></>
    ));
  }
  const ready = state === "ready";
  return frame("Please read this contract", `${ready ? "You can sign at the bottom." : "Someone else needs to sign first, so you can read it now and sign later with this same link."} The last day to sign is ${dayText(signing.signBy)}.`, (
    <>
      <NoteOpened token={token} />
      <Card className="mb-6"><ContractText text={frozen} /></Card>
      <Card title={ready ? "Your answer" : "Not your turn yet"}>
        <p className="mb-4">{ready ? "If anything is unclear, ask the sender or a lawyer before you sign. You can only answer once." : "Come back once the others have signed. We don’t send reminders."}</p>
        <SigningForm token={token} fingerprint={signing.fingerprint} canSign={ready} />
      </Card>
      <p className="mt-6 text-soft">We keep the name you type and the time you answer, and when you first opened this page. We don’t add your internet address or device to the contract.</p>
    </>
  ));
}
