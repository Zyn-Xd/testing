import { Notices } from "@/components/studio/team/notices";
import { Pages } from "@/components/studio/team/pages";
import { Empty, PageHead } from "@/components/studio/ui";
import { pageMember } from "@/lib/platform/session";
import { pageNumber } from "@/lib/platform/team/history";
import { listNotices, NOTICES_A_PAGE, unreadCount } from "@/lib/platform/team/notify";
import { whenText } from "@/lib/platform/team/time";

type Props = { params: Promise<{ org: string }>; searchParams: Promise<{ page?: string | string[] }> };

export default async function Page({ params, searchParams }: Props) {
  const { org, user } = await pageMember((await params).org);
  const page = pageNumber((await searchParams).page);
  const [{ notices, total }, unread] = await Promise.all([listNotices(org.id, user.id, page), unreadCount(org.id, user.id)]);
  return (
    <>
      <PageHead title="Notifications" note="Only you see these. They’re not sent by email. Read ones are deleted after 90 days." />
      {notices.length ? (
        <Notices handle={org.handle} unread={unread} notices={notices.map((n) => ({ id: n.id, text: n.text, path: n.path, when: whenText(n.created_at, org.timezone), unread: n.read_at === null }))} />
      ) : (
        <Empty><p>Nothing yet. You’ll be told here when your role changes, someone joins or there’s an announcement.</p></Empty>
      )}
      <Pages page={page} total={total} size={NOTICES_A_PAGE} address={(n) => `/studio/${org.handle}/team/notices?page=${n}`} />
    </>
  );
}
