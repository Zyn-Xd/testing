import type { ReactNode } from "react";
import { SiteTabs } from "@/components/studio/site/tabs";
import { PageHead } from "@/components/studio/ui";
import { pageMember } from "@/lib/platform/session";
import { countOpen } from "@/lib/platform/site/messages";

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "manage");
  return <><PageHead title="Website" /><SiteTabs handle={org.handle} open={await countOpen(org.id)} />{children}</>;
}
