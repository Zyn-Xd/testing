import type { Metadata } from "next";
import type { ReactNode } from "react";
import { MoneyTabs } from "@/components/studio/money/money-tabs";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Money", robots: { index: false } };

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "money");
  return <><MoneyTabs base={`/studio/${org.handle}/money`} />{children}</>;
}
