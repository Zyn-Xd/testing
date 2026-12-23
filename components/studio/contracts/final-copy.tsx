import { dayText, timeText } from "@/lib/platform/contracts/dates";
import type { SignerStatus, Status } from "@/lib/platform/contracts/types";
import { ContractText } from "./contract-text";
import "./print.css";

export type CopySigner = { name: string; part: string; status: SignerStatus; signedName: string | null; answeredAt: number | null };
type Props = { text: string; fingerprint: string; orgName: string; timezone: string; sentAt: number; signBy: string; completedAt: number | null; outcome: Status; signers: CopySigner[] };

/** The sent text with its signing record. This is the part of the page that prints. */
export const FinalCopy = ({ text, fingerprint, orgName, timezone, sentAt, signBy, completedAt, outcome, signers }: Props) => (
  <article id="contract-copy">
    <ContractText text={text} />
    <section aria-label="Signing record" className="mt-10 border-t-2 border-line pt-6">
      <h3>Signing record</h3>
      <p className="mt-3">Sent by {orgName} on {timeText(sentAt, timezone)}. {completedAt ? `Signed by everyone on ${timeText(completedAt, timezone)}.` : outcome === "sent" ? `Not signed by everyone yet. Last day to sign: ${dayText(signBy)}.` : `This contract was ${outcome}.`}</p>
      <ol className="mt-4 grid gap-4">
        {signers.map((signer, i) => (
          <li key={i} className="break-inside-avoid rounded-[20px] border-2 border-line p-4 [overflow-wrap:anywhere]">
            <b>{signer.name}</b>{signer.part && <span className="text-soft">, {signer.part}</span>}
            {signer.status === "signed" && signer.answeredAt !== null
              ? <p>Typed the name <b>{signer.signedName}</b> and ticked to agree on {timeText(signer.answeredAt, timezone)}.</p>
              : <p>{signer.status === "declined" ? "Declined." : "Not signed yet."}</p>}
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[15px] [overflow-wrap:anywhere]">Fingerprint of the text (SHA-256): <code>{fingerprint}</code></p>
      <p className="mt-2 text-[15px] text-soft">Each signer used a private link. This record shows what was typed and when. It doesn’t prove who was holding the link.</p>
    </section>
  </article>
);
