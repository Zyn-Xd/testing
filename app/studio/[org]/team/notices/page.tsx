import { NoticeChoices } from "@/components/studio/team/notice-choices";
import { Notices } from "@/components/studio/team/notices";
import { Pages } from "@/components/studio/team/pages";
import { Empty, PageHead } from "@/components/studio/ui";
import { pageMember } from "@/lib/platform/session";
import { pageNumber } from "@/lib/platform/team/history";
import { listNotices, NOTICES_A_PAGE, noticesOff, unreadCount } from "@/lib/platform/team/notify";
import { can } from "@/lib/platform/permissions";
import { kindNames, noticeKinds } from "@/lib/platform/team/notice-kinds";
import { whenText } from "@/lib/platform/team/time";

export const metadata = { title: "Notifications" };

type Props = { params: Promise<{ org: string }>; searchParams: Promise<{ page?: string | string[] }> };

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org);
  const { org, user, role } = member;
  const kinds = kindNames.filter((kind) => can(role, noticeKinds[kind].needs));
  const page = pageNumber((await searchParams).page);
  const [{ notices, total }, unread, off] = await Promise.all([listNotices(org.id, user.id, page), unreadCount(org.id, user.id), noticesOff(member)]);
  return (
    <>
      <PageHead title="Notifications" note="Only you see these. They’re not sent by email. Read ones are deleted after 90 days." />
      {notices.length ? (
        <Notices handle={org.handle} unread={unread} notices={notices.map((n) => ({ id: n.id, text: n.text, path: n.path, when: whenText(n.created_at, org.timezone), unread: n.read_at === null }))} />
      ) : (
        <Empty><p>Nothing yet. You’ll be told here when your role changes, someone joins or there’s an announcement.</p></Empty>
      )}
      <Pages page={page} total={total} size={NOTICES_A_PAGE} address={(n) => `/studio/${org.handle}/team/notices?page=${n}`} />
      {kinds.length > 0 && <NoticeChoices handle={org.handle} kinds={kinds.map((kind) => ({ kind, on: !off.includes(kind) }))} />}
    </>
  );
}
