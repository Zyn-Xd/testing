import type { Metadata } from "next";
import { ContractText } from "@/components/studio/contracts/contract-text";
import { DraftForm } from "@/components/studio/contracts/draft-form";
import { StarterNote, StatusBadge } from "@/components/studio/contracts/parts";
import { ChangeSent, CopyButton, LinkManager } from "@/components/studio/contracts/sent-actions";
import { Badge, ButtonLink, Card, PageHead, Problem, TextLink } from "@/components/studio/ui";
import { addDays, dayText, timeText, todayIn } from "@/lib/platform/contracts/dates";
import { getDocument, isUnchanged } from "@/lib/platform/contracts/documents";
import { found } from "@/lib/platform/contracts/page";
import { listEvents } from "@/lib/platform/contracts/record";
import type { EventKind } from "@/lib/platform/contracts/types";
import { listCore } from "@/lib/platform/core";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Contract" };
const eventNames: Record<EventKind, string> = { created: "Draft made", copied: "Copied as a new contract", sent: "Sent", opened: "Opened", signed: "Signed", declined: "Declined", completed: "Finished", cancelled: "Cancelled", extended: "New last day to sign", new_link: "New link made", link_off: "Link turned off" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org, id } = await params;
  const member = await pageMember(org);
  const doc = await found(getDocument(member, id));
  const { handle, timezone } = member.org;
  const [base, today, write, canFees, draft] = [`/studio/${handle}/contracts`, todayIn(timezone), can(member.role, "write"), can(member.role, "money"), doc.status === "draft"];
  const editing = draft && write;
  const [clients, models, jobs] = editing ? await Promise.all([listCore("clients", member.org.id), listCore("models", member.org.id), listCore("jobs", member.org.id)]) : [[], [], []];
  // Records that are put away can stay on a contract, but aren't offered for one.
  const records = {
    clients: clients.filter((c) => c.status !== "archived" || c.id === doc.client?.id).map(({ id, name }) => ({ id, name })),
    models: models.filter((m) => m.status !== "archived" || m.id === doc.model?.id).map(({ id, name }) => ({ id, name })),
    jobs: jobs.filter((j) => j.status !== "cancelled" || j.id === doc.job?.id).map(({ id, title }) => ({ id, name: title })),
  };
  const [events, unchanged] = await Promise.all([listEvents(member.org.id, id), draft ? true : isUnchanged(doc)]);
  const facts = [["Client", doc.client?.name], ["Model", doc.model?.name], ["Booking", doc.job?.name], ["Template", doc.template && `${doc.template.name}, version ${doc.template.version}`], ["Last day to sign", doc.signBy && dayText(doc.signBy)], ["Contract ends", !draft && doc.endsOn ? dayText(doc.endsOn) : null]].filter(([, value]) => value);
  return (
    <>
      <TextLink href={base}>All contracts</TextLink>
      <PageHead title={doc.title}>
        {!draft && <ButtonLink href={`${base}/${id}/print`} look="quiet">Final copy</ButtonLink>}
        {write && !draft && <CopyButton handle={handle} id={id} />}
      </PageHead>
      <div className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2">
        <StatusBadge status={doc.status} late={doc.signBy !== null && doc.signBy < today} />
        {doc.fees && <Badge>Contains fees</Badge>}
        {doc.copiedFrom && <TextLink href={`${base}/${doc.copiedFrom}`}>Copied from another contract</TextLink>}
      </div>
      {facts.length > 0 && <dl className="mb-6 flex flex-wrap gap-x-10 gap-y-3">{facts.map(([name, value]) => <div key={name}><dt className="text-[15px] text-soft">{name}</dt><dd className="font-semibold [overflow-wrap:anywhere]">{value}</dd></div>)}</dl>}
      {doc.template?.starter && draft && <div className="mb-6"><StarterNote /></div>}
      {!unchanged && <div className="mb-6"><Problem>The text of this contract no longer matches its fingerprint, so nobody can sign it. Don’t rely on it. Cancel it, and copy it as a new one.</Problem></div>}
      {editing ? (
        <DraftForm handle={handle} doc={doc} canFees={canFees} today={today} signBy={addDays(today, 14)} records={records} />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[3fr_2fr]">
          <Card><ContractText text={doc.frozen ?? doc.body} values={draft ? doc.values : undefined} /></Card>
          <div className="grid gap-5">
            <Card title="Signers">
              {doc.inOrder && <p className="mb-3">They sign one after another.</p>}
              <ol className="grid gap-4">
                {doc.signers.map((s) => (
                  <li key={s.id} className="border-b border-line pb-3 [overflow-wrap:anywhere]">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><b>{s.name}</b>{s.part && <span className="text-soft">{s.part}</span>}<Badge tone={s.status === "signed" ? "good" : s.status === "declined" ? "bad" : "plain"}>{s.status === "signed" ? "Signed" : s.status === "declined" ? "Declined" : s.openedAt ? "Opened" : "Waiting"}</Badge></div>
                    {s.email && <p className="text-soft">{s.email}</p>}
                    {s.answeredAt !== null && <p>{timeText(s.answeredAt, timezone)}{s.signedName && s.signedName !== s.name && `. Typed “${s.signedName}”`}</p>}
                    {s.reason && <p>Reason: {s.reason}</p>}
                  </li>
                ))}
              </ol>
              {doc.signers.length === 0 && <p>Nobody yet.</p>}
            </Card>
            {write && (doc.status === "sent" || doc.status === "completed") && <LinkManager handle={handle} id={id} signers={doc.signers.map(({ id: signer, name, hasLink }) => ({ id: signer, name, hasLink }))} />}
            {write && !draft && <ChangeSent handle={handle} id={id} status={doc.status} signBy={doc.signBy ?? today} today={today} fees={doc.fees} canFees={canFees} />}
            {doc.fingerprint && <Card title="Fingerprint"><p className="[overflow-wrap:anywhere]"><code>{doc.fingerprint}</code></p><p className="mt-3">This is the SHA-256 of the text that was sent. Changing one letter would change it. <a href={`/api/studio/${handle}/contracts/documents/${id}/text`} className="font-semibold underline">Download the exact text</a> to check it yourself.</p></Card>}
          </div>
        </div>
      )}
      <Card title="What happened" className="mt-5">
        <ol className="grid gap-2.5">{events.map((e) => <li key={e.id} className="[overflow-wrap:anywhere]"><b>{eventNames[e.kind]}</b>, {e.who} <span className="text-soft">{timeText(e.at, timezone)}</span>{e.detail && <span className="block">{e.detail}</span>}</li>)}</ol>
      </Card>
    </>
  );
}
