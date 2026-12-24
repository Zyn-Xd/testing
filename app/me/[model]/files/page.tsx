import type { Metadata } from "next";
import Link from "next/link";
import { SendFile } from "@/components/me/send-file";
import { Press } from "@/components/studio/save-form";
import { Badge, Card, PageHead } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { sizeText } from "@/lib/platform/files/types";
import { type OwnContract, ownContracts, ownFiles, TAKE_BACK } from "@/lib/platform/me/files";
import { pageModel } from "@/lib/platform/me/visit";

export const metadata: Metadata = { title: "Files" };

function stateOf({ status, mine }: OwnContract) {
  if (status === "completed") return <Badge tone="good">Signed by everyone</Badge>;
  if (status === "declined" || status === "cancelled") return <Badge>{status === "declined" ? "Declined" : "Cancelled"}</Badge>;
  return mine === "waiting" ? <Badge tone="warn">Waiting for you to sign</Badge> : <Badge>Waiting for the others</Badge>;
}

export default async function Page({ params }: { params: Promise<{ model: string }> }) {
  const visit = await pageModel((await params).model);
  const [files, contracts] = await Promise.all([ownFiles(visit), ownContracts(visit)]);
  const { org, today } = visit;
  const now = Date.now();
  const row = "flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-3 first:border-0 first:pt-0";
  return (
    <>
      <PageHead title="Files" note={`Papers between you and ${org}`} />
      <div className="grid gap-5">
        {contracts.length > 0 && (
          <Card title="Contracts">
            <ul>
              {contracts.map((c) => <li key={c.id} className={row}><Link href={`/me/${visit.model_id}/files/${c.id}`} className="font-semibold wrap-anywhere underline underline-offset-4">{c.title}</Link>{stateOf(c)}{c.status === "completed" && c.ends_on && <span className="text-soft">until {shortDay(c.ends_on)}</span>}{c.status === "sent" && c.mine === "waiting" && <span className="w-full text-soft">Sign by {shortDay(c.sign_by)}, with the private link {org} sent you. If you’ve lost it, ask them for a new one.</span>}</li>)}
            </ul>
          </Card>
        )}
        <Card title="Your files">
          {files.length ? (
            <ul>
              {files.map((f) => (
                <li key={f.id} className={row}>
                  <span className="min-w-0 flex-1 basis-[220px]"><a href={`/api/studio/me/${visit.model_id}/files/${f.id}`} download className="font-semibold wrap-anywhere underline underline-offset-4">{f.name}</a><span className="block text-sm text-soft">{f.kind}, {sizeText(f.size)}, {f.by_model ? "sent by you" : `from ${org}`}</span></span>
                  {f.expires_on && <Badge tone={f.expires_on < today ? "bad" : "plain"}>{f.expires_on < today ? "Ran out" : "Until"} {shortDay(f.expires_on)}</Badge>}
                  {f.by_model === 1 && f.created_at > now - TAKE_BACK && <Press path={`me/${visit.model_id}/files/${f.id}`} ask={`Take back ${f.name}? Your agency won’t have it any more.`} about={f.name}>Take back</Press>}
                </li>
              ))}
            </ul>
          ) : <p className="text-soft">Nothing here yet. Files {org} shares with you, and ones you send, are listed here.</p>}
        </Card>
        <Card title={`Send ${org} a file`}>
          <p className="mb-4 text-soft">A passport, permit or signed release, for example. Only people at {org} who change records can open it. You can take it back for a day.</p>
          <SendFile path={`me/${visit.model_id}/files`} />
        </Card>
      </div>
    </>
  );
}
