import { Pages, toPage } from "@/components/studio/pages";
import type { Metadata } from "next";
import { ContractText } from "@/components/studio/contracts/contract-text";
import { StarterNote } from "@/components/studio/contracts/parts";
import { ArchiveButton, TemplateForm } from "@/components/studio/contracts/template-form";
import { ButtonLink, Card, PageHead, TextLink } from "@/components/studio/ui";
import { found } from "@/lib/platform/contracts/page";
import { pageNumber } from "@/lib/platform/contracts/access";
import { timeText } from "@/lib/platform/contracts/dates";
import { getTemplate, getVersion, listVersions } from "@/lib/platform/contracts/templates";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Contract template" };

export default async function Page({ params, searchParams }: { params: Promise<{ org: string; id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { org, id } = await params;
  const query = await searchParams;
  const member = await pageMember(org);
  const template = await found(getTemplate(member, id));
  const page = pageNumber(query.page);
  // ?from=3 opens the editor with the text of version 3.
  const [{ versions, more }, start] = await Promise.all([listVersions(member, id, page), query.from ? found(getVersion(member, id, pageNumber(query.from))) : undefined]);
  const base = `/studio/${member.org.handle}/contracts`;
  const write = can(member.role, "write");
  return (
    <>
      <TextLink href={`${base}/templates`}>All templates</TextLink>
      <PageHead title={template.name} note={`Version ${template.version}${template.archived ? ". Put away" : ""}`}>
        {write && <ButtonLink href={`${base}/templates/new?copy=${id}`} look="quiet">Copy</ButtonLink>}
        {write && <ArchiveButton handle={member.org.handle} id={id} archived={template.archived} />}
        {write && !template.archived && <ButtonLink href={`${base}/new?template=${id}`} look="red">Make a contract</ButtonLink>}
      </PageHead>
      {template.starter && <div className="mb-6"><StarterNote /></div>}
      {write ? <TemplateForm key={start?.version ?? "now"} handle={member.org.handle} template={template} start={start} canFees={can(member.role, "money")} /> : <Card><ContractText text={template.body} /></Card>}
      <Card title="Versions" className="mt-5">
        <p className="mb-3">Contracts keep the text they were made with. Saving a new version doesn’t change them.</p>
        <ol className="grid gap-1">
          {versions.map((v) => <li key={v.version} className="flex flex-wrap items-center gap-x-4"><TextLink href={`${base}/templates/${id}/versions/${v.version}`}>Version {v.version}</TextLink><span className="text-soft">{v.madeBy}, {timeText(v.createdAt, member.org.timezone)}</span>{v.note && <span>{v.note}</span>}</li>)}
        </ol>
        <Pages to={toPage(`${base}/templates/${id}`)} page={page} more={more} />
      </Card>
    </>
  );
}
