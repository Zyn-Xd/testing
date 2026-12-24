import Link from "next/link";
import { Press } from "@/components/studio/save-form";
import { KeyMaker } from "@/components/studio/team/key-maker";
import { Badge, ButtonLink, Card, PageHead, Table } from "@/components/studio/ui";
import { listKeys } from "@/lib/platform/api/keys";
import { whatIsOpen } from "@/lib/platform/api/open";
import { scopeKeys, scopes } from "@/lib/platform/api/parts";
import { addDays, shortDay, todayIn } from "@/lib/platform/bookings/days";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { whenText } from "@/lib/platform/team/time";

export const metadata = { title: "Connections" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const member = await pageMember((await params).org, "manage");
  const { org, role } = member;
  const [keys, open] = await Promise.all([listKeys(member), whatIsOpen(org)]);
  const today = todayIn(org.timezone);
  const base = `/studio/${org.handle}`;
  return (
    <>
      <PageHead title="Connections" note="Everything outside the team that can see something of yours, and what each one gives away."><ButtonLink look="quiet" href={`${base}/team/connections/api`}>Guide for programmers</ButtonLink></PageHead>
      <div className="grid gap-8">
        <section>
          <h2 className="mb-3 text-2xl">Open now</h2>
          {open.length ? (
            <Table label="Open now" head={["What", "How many", "What it gives away"]}>
              {open.map(({ what, count, gives, path }) => (
                <tr key={what}><td className="min-w-40"><Link href={`${base}/${path}`} className="font-semibold underline underline-offset-4">{what}</Link></td><td className="tabular-nums">{count}</td><td className="min-w-64">{gives}</td></tr>
              ))}
            </Table>
          ) : <p className="text-soft">Nothing is open to anyone outside the team, unless a key below is.</p>}
        </section>
        <section>
          <h2 className="mb-3 text-2xl">Keys for other programs</h2>
          {keys.length ? (
            <Table label="Keys for other programs" head={["For", "Can read", "Made by", "Works until", "Last used", ""]}>
              {keys.map((key) => (
                <tr key={key.id}>
                  <td className="min-w-32 font-semibold wrap-anywhere">{key.name}</td>
                  <td className="min-w-32">{key.scopes.map((scope) => scopes[scope].name).join(", ")}</td>
                  <td>{key.by}</td>
                  <td className="whitespace-nowrap">{key.ended ? <Badge tone="warn">{`Ended ${shortDay(key.expires_on)}`}</Badge> : shortDay(key.expires_on)}</td>
                  <td className="whitespace-nowrap">{key.used_at ? whenText(key.used_at, org.timezone) : "Never"}</td>
                  <td><Press path={`${org.handle}/team/keys/${key.id}`} about={key.name} ask="Cancel this key? The program using it stops at once.">Cancel</Press></td>
                </tr>
              ))}
            </Table>
          ) : <p className="text-soft">No keys. You only need one if a program of your own should read your records.</p>}
        </section>
        <Card title="Make a key" className="max-w-[760px]">
          <p className="mb-4">A key lets a program read your records. It can’t change anything. It stops on its last day, when anyone here cancels it, or when you leave or stop being a manager.</p>
          <KeyMaker path={`${org.handle}/team/keys`} today={today} suggested={addDays(today, 90)} parts={scopeKeys.filter((scope) => scope !== "money" || can(role, "money")).map((scope) => ({ value: scope, name: `${scopes[scope].name}. ${scopes[scope].note}` }))} />
        </Card>
      </div>
    </>
  );
}
