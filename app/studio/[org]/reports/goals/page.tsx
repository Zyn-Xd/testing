import Link from "next/link";
import { Pick } from "@/components/studio/pick";
import { ReportViews } from "@/components/studio/report-views";
import { Press, SaveForm } from "@/components/studio/save-form";
import { Badge, Card, Empty, Input, PageHead, tab } from "@/components/studio/ui";
import { monthName, monthOf } from "@/lib/format";
import { shortDay } from "@/lib/platform/bookings/days";
import { moneyText } from "@/lib/platform/money";
import { can } from "@/lib/platform/permissions";
import { type Goal, goalYears, yearGoals } from "@/lib/platform/reports/goals";
import { goalKindKeys, goalKinds, spanOf } from "@/lib/platform/reports/pace";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Goals" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<{ year?: string | string[] }> };
const states = { waiting: ["plain", "Not started"], early: ["plain", "Too soon to say"], reached: ["good", "Reached"], on: ["good", "On the way"], behind: ["warn", "Behind"], missed: ["bad", "Not reached"] } as const;

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org);
  const { org, role } = member;
  const years = goalYears(member);
  const asked = (await searchParams).year;
  const year = years.find((n) => String(n) === asked) ?? years[1];
  const goals = await yearGoals(member, year);
  const money = can(role, "money");
  const manage = can(role, "manage");
  const base = `/studio/${org.handle}/reports/goals`;
  const text = (goal: Goal, value: number) => (goalKinds[goal.kind].money ? moneyText(value, org.currency) : String(value));
  const months = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1).padStart(2, "0"), name: monthName({ year, month: i }) }));
  const periods = [...new Set(goals.map(({ period }) => period))];
  /** The guess in words, with everything it was made from. */
  const paceText = (goal: Goal) => {
    const end = shortDay(spanOf(goal.period).to);
    if (goal.state === "waiting") return goal.ahead ? `${text(goal, goal.ahead)} already booked for it.` : "It hasn’t begun.";
    if (goal.state === "reached") return goal.day < goal.days ? `Reached with ${goal.days - goal.day} ${goal.days - goal.day === 1 ? "day" : "days"} to go.` : "Reached.";
    if (goal.state === "missed") return `${text(goal, goal.target - goal.soFar)} short.`;
    if (goal.state === "early") return `${goal.day} of ${goal.days} days gone. A guess from so few would be wild.`;
    if (goal.by === "booked") return `${text(goal, goal.expected!)} by ${end}, counting ${text(goal, goal.ahead)} already confirmed for later.`;
    return `At this pace, about ${text(goal, goal.expected!)} by ${end}. That is ${text(goal, goal.soFar)} in ${goal.day} ${goal.day === 1 ? "day" : "days"}, carried on at the same rate for all ${goal.days}.`;
  };
  return (
    <>
      <PageHead title={`Goals for ${year}`} note="What you hope to reach, and how it’s going." />
      <ReportViews handle={org.handle} now="Goals" money={money} />
      <nav aria-label="Year" className="mb-6 flex flex-wrap gap-1">{years.map((n) => <Link key={n} href={`${base}?year=${n}`} aria-current={n === year ? "page" : undefined} className={tab}>{n}</Link>)}</nav>
      {goals.length === 0 && <Empty><p>{manage ? "No goals for this year yet. Set one below: a whole year, or a single month." : "No goals are set for this year. An owner or manager can set them."}</p></Empty>}
      <div className="grid gap-8">
        {periods.map((period) => (
          <section key={period}>
            <h2 className="mb-3 text-2xl">{period.length === 4 ? "The whole year" : monthName(monthOf(`${period}-01`))}</h2>
            <ul className="grid gap-4 md:grid-cols-2">
              {goals.filter((goal) => goal.period === period).map((goal) => {
                const { name, note } = goalKinds[goal.kind];
                const [tone, state] = states[goal.state];
                const share = Math.max(0, Math.round((goal.soFar / goal.target) * 100));
                return (
                  <li key={goal.id} className="rounded-[14px] border border-line bg-field p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-xl font-semibold">{name}</h3><Badge tone={tone}>{state}</Badge></div>
                    <p className="text-soft">{note}</p>
                    <p className="mt-3 text-xl tabular-nums">{`${text(goal, goal.soFar)} of ${text(goal, goal.target)}, or ${share}%`}</p>
                    <div aria-hidden className="mt-2 h-3 overflow-hidden rounded-full bg-card"><div className="h-full bg-rose" style={{ width: `${Math.min(100, share)}%` }} /></div>
                    <p className="mt-3">{paceText(goal)}</p>
                    <p className="mt-1 text-soft">{goal.lastAll ? `${goal.day > 0 && goal.day < goal.days ? `By the same day a year before: ${text(goal, goal.lastThen)}. ` : ""}In all that time a year before: ${text(goal, goal.lastAll)}.` : "There is nothing from a year before to compare with."}</p>
                    {manage && <Press path={`${org.handle}/reports/goals/${goal.id}`} about={name} ask="Delete this goal? What it counts stays as it is.">Delete</Press>}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
        {goals.some(({ state }) => state === "on" || state === "behind") && <p className="max-w-[70ch] text-soft">The pace treats every day alike. If your work comes in seasons, the year before is the better guide.</p>}
        {manage && (
          <Card title="Set a goal" className="max-w-[760px]">
            <SaveForm key={year} path={`${org.handle}/reports/goals`} button="Set the goal">
              <Pick label="What to count" name="kind" options={goalKindKeys.filter((kind) => money || !goalKinds[kind].money).map((kind) => ({ value: kind, name: goalKinds[kind].name }))} />
              <Pick label="For" name="month" empty={`The whole of ${year}`} options={months} />
              <input type="hidden" name="year" value={year} />
              <Input label={`Goal, in ${org.currency} or as a number`} name="target" required maxLength={20} inputMode="decimal" />
              <p className="col-span-full text-soft">Setting one that’s already there changes it.</p>
            </SaveForm>
          </Card>
        )}
      </div>
    </>
  );
}
