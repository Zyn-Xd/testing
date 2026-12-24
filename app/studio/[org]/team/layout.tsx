import type { ReactNode } from "react";
import { TeamTabs } from "@/components/studio/team/team-tabs";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { unreadCount } from "@/lib/platform/team/notify";

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ org: string }> }) {
  const { org, user, role } = await pageMember((await params).org);
  const tabs = [
    { path: "", name: "People" },
    { path: "news", name: "Announcements" },
    { path: "notices", name: "Notifications", unread: await unreadCount(org.id, user.id) },
    ...(can(role, "manage") ? [{ path: "branches", name: "Branches" }, { path: "links", name: "Private links" }, { path: "connections", name: "Connections" }, { path: "history", name: "History" }, { path: "settings", name: "Settings" }] : []),
  ];
  return <><TeamTabs base={`/studio/${org.handle}/team`} tabs={tabs} />{children}</>;
}
