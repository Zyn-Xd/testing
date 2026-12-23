import type { Metadata } from "next";
import type { ReactNode } from "react";
import { StudioMenu } from "@/components/studio/studio-menu";
import { modules } from "@/lib/platform/modules";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Studio", robots: { index: false } };

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ org: string }> }) {
  const { org, role, user } = await pageMember((await params).org);
  const links = modules.filter((m) => m.ready && can(role, m.needs)).map(({ path, name, group, icon }) => ({ path, name, group, icon }));
  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[228px_minmax(0,1fr)] print:block">
      <StudioMenu name={org.name} handle={org.handle} person={user.name} links={links} />
      <main className="mx-auto w-full max-w-[1280px] px-5 pt-7 pb-24 sm:px-8">{children}</main>
    </div>
  );
}
