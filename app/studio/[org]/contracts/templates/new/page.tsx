import type { Metadata } from "next";
import { TextLink } from "@/components/studio/contracts/parts";
import { TemplateForm } from "@/components/studio/contracts/template-form";
import { PageHead } from "@/components/studio/ui";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "New template" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org, role } = await pageMember((await params).org, "write");
  return <><TextLink href={`/studio/${org.handle}/contracts/templates`}>All templates</TextLink><PageHead title="New template" /><TemplateForm handle={org.handle} canFees={can(role, "money")} /></>;
}
