import type { Metadata } from "next";
import { ClientForm } from "@/components/studio/clients/client-form";
import { PageHead } from "@/components/studio/ui";
import { tagsInUse } from "@/lib/platform/clients/queries";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Add a client" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "write");
  return <><PageHead title="Add a client" /><ClientForm org={org.handle} tagsInUse={await tagsInUse(org.id)} /></>;
}
