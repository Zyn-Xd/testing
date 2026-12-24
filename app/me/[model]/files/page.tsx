import type { Metadata } from "next";
import { SendFile } from "@/components/me/send-file";
import { OwnContracts } from "@/components/studio/contracts/own-contracts";
import { Press } from "@/components/studio/save-form";
import { Badge, Card, PageHead } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { ownContracts } from "@/lib/platform/contracts/own";
import { sizeText } from "@/lib/platform/files/types";
import { ownFiles, TAKE_BACK } from "@/lib/platform/me/files";
import { pageModel } from "@/lib/platform/me/visit";

export const metadata: Metadata = { title: "Files" };

export default async function Page({ params }: { params: Promise<{ model: string }> }) {
  const visit = await pageModel((await params).model);
  const [files, contracts] = await Promise.all([ownFiles(visit), ownContracts({ about: "model", orgId: visit.org_id, recordId: visit.model_id, userId: visit.user.id })]);
  const { org, today } = visit;
  const now = Date.now();
  const row = "flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-3 first:border-0 first:pt-0";
  return (
    <>
      <PageHead title="Files" note={`Papers between you and ${org}`} />
      <div className="grid gap-5">
        {contracts.length > 0 && <OwnContracts base={`/me/${visit.model_id}/files`} org={org} contracts={contracts} />}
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
