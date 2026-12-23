import type { Metadata } from "next";
import { ContractText } from "@/components/studio/contracts/contract-text";
import { TextLink } from "@/components/studio/contracts/parts";
import { ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { pageNumber } from "@/lib/platform/contracts/access";
import { timeText } from "@/lib/platform/contracts/dates";
import { found } from "@/lib/platform/contracts/page";
import { getVersion } from "@/lib/platform/contracts/templates";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Template version" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string; version: string }> }) {
  const { org, id, version } = await params;
  const member = await pageMember(org);
  const old = await found(getVersion(member, id, pageNumber(version)));
  const path = `/studio/${member.org.handle}/contracts/templates/${id}`;
  return (
    <>
      <TextLink href={path}>Back to the template</TextLink>
      <PageHead title={`Version ${old.version}`} note={[`${old.madeBy}, ${timeText(old.createdAt, member.org.timezone)}`, old.note].filter(Boolean).join(". ")}>{can(member.role, "write") && <ButtonLink href={`${path}?from=${old.version}`} look="quiet">Edit from this version</ButtonLink>}</PageHead>
      <Card><ContractText text={old.body} /></Card>
    </>
  );
}
