import type { Metadata } from "next";
import { Pager } from "@/components/studio/clients/parts";
import { Pick } from "@/components/studio/pick";
import { TaskList } from "@/components/studio/clients/tasks";
import { Button, Empty, PageHead } from "@/components/studio/ui";
import { openTasks, PAGE, pageNumber, peopleIn, todayIn } from "@/lib/platform/clients/queries";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Follow-ups" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const { org, role } = await pageMember((await params).org);
  const asked = await searchParams;
  const people = await peopleIn(org.id);
  const who = asked.who === "nobody" || people.some(({ id }) => id === asked.who) ? String(asked.who) : "";
  const all = asked.when === "all";
  const page = pageNumber(asked.page);
  const today = todayIn(org);
  const { tasks, total } = await openTasks(org.id, { who: who || null, until: all ? "9999-12-31" : today, page });
  const base = `/studio/${org.handle}/clients/tasks`;
  return (
    <>
      <PageHead title="Follow-ups" note={all ? "Everything still to do, soonest first." : "Everything due today or overdue, oldest first."} />
      <form method="get" className="mb-6 grid items-end gap-3.5 sm:grid-cols-[1fr_1fr_auto]">
        <Pick label="Who" name="who" defaultValue={who} options={[["", "Everyone"], ["nobody", "Nobody yet"], ...people.map(({ id, name }) => [id, name] as const)]} />
        <Pick label="When" name="when" defaultValue={all ? "all" : ""} options={[["", "Due and overdue"], ["all", "Later ones too"]]} />
        <Button type="submit">Show</Button>
      </form>
      {tasks.length ? <TaskList org={org.handle} canWrite={can(role, "write")} people={people} today={today} tasks={tasks} showClient /> : <Empty>{total ? "There is nothing on this page." : "Nothing to follow up. You can add a follow-up on a client’s page."}</Empty>}
      <Pager path={base} query={{ who, when: all ? "all" : "" }} page={page} total={total} size={PAGE} />
    </>
  );
}
