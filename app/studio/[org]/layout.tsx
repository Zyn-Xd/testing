import type { Metadata } from "next";
import type { ReactNode } from "react";
import { StudioMenu } from "@/components/studio/studio-menu";
import { modules } from "@/lib/platform/modules";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { unreadTalks } from "@/lib/platform/talks/agency";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Studio", robots: { index: false } };

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ org: string }> }) {
  const member = await pageMember((await params).org);
  const { org, role, user } = member;
  const unread = await unreadTalks(member);
  const links = modules.filter((m) => m.ready && can(role, m.needs)).map(({ path, name, group, icon }) => ({ path, name, group, icon, count: path === "inbox" ? unread : 0 }));
  return (
    <div className="min-h-svh lg:grid lg:grid-cols-[228px_minmax(0,1fr)] print:block">
      <a href="#main" className="absolute left-4 z-50 -translate-y-24 rounded-[10px] bg-ink px-4 py-3 font-semibold text-page focus:translate-y-4 print:hidden">Skip to the page</a>
      <StudioMenu name={org.name} handle={org.handle} person={user.name} links={links} />
      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1280px] px-5 outline-none pt-7 pb-24 sm:px-8">{children}</main>
    </div>
  );
}
