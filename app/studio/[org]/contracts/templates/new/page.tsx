import type { Metadata } from "next";
import { TextLink } from "@/components/studio/contracts/parts";
import { TemplateForm } from "@/components/studio/contracts/template-form";
import { PageHead } from "@/components/studio/ui";
import { found } from "@/lib/platform/contracts/page";
import { getTemplate } from "@/lib/platform/contracts/templates";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "New template" };

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const member = await pageMember((await params).org, "write");
  const { copy } = await searchParams;
  // ?copy=<id> starts from another template's text. Nothing is kept until it's saved.
  const from = typeof copy === "string" ? await found(getTemplate(member, copy)) : undefined;
  return (
    <>
      <TextLink href={`/studio/${member.org.handle}/contracts/templates`}>All templates</TextLink>
      <PageHead title="New template" note={from && `Starts as a copy of “${from.name}”. Changing one won’t change the other.`} />
      <TemplateForm handle={member.org.handle} from={from && { name: `${from.name} (copy)`.slice(0, 120), body: from.body, fees: from.fees }} canFees={can(member.role, "money")} />
    </>
  );
}
