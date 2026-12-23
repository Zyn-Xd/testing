import Link from "next/link";
import { TeamTasks } from "@/components/studio/team-tasks";
import { Badge, Card, Empty, PageHead } from "@/components/studio/ui";
import { needsAttention } from "@/lib/platform/attention";
import { todayIn } from "@/lib/platform/bookings/days";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { listTasks } from "@/lib/platform/tasks";

export const metadata = { title: "To do" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const member = await pageMember((await params).org);
  const [groups, tasks] = await Promise.all([needsAttention(member), listTasks(member)]);
  const base = `/studio/${member.org.handle}`;
  return (
    <>
      <PageHead title="To do" note="What is waiting for someone, taken from your bookings, contracts, clients and money." />
      <TeamTasks {...tasks} handle={member.org.handle} me={member.user.id} today={todayIn(member.org.timezone)} canWrite={can(member.role, "write")} />
      {groups.length ? (
        <div className="grid items-start gap-4 lg:grid-cols-2">
          {groups.map(({ key, title, why, items, more }) => (
            <Card key={key} title={title}>
              <p className="text-soft">{why}</p>
              <ul className="mt-2">
                {items.map((item) => (
                  <li key={item.id} className="border-t border-line first:border-0">
                    <Link href={`${base}/${item.path}`} className="group flex items-center justify-between gap-4 py-3">
                      <span><b className="font-semibold wrap-anywhere group-hover:underline">{item.name}</b>{item.note && <span className="block text-sm wrap-anywhere text-soft">{item.note}</span>}</span>
                      {item.late && <Badge tone="bad">Late</Badge>}
                    </Link>
                  </li>
                ))}
              </ul>
              {more && <p className="border-t border-line pt-3 text-sm text-soft">There are more. They show here as you finish these.</p>}
            </Card>
          ))}
        </div>
      ) : <Empty><p>Nothing is waiting. Overdue invoices, options about to end, unsigned contracts and tasks show here.</p></Empty>}
    </>
  );
}
