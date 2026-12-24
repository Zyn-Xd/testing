import Link from "next/link";
import { Pages, toPage } from "@/components/studio/pages";
import { SaveForm } from "@/components/studio/save-form";
import { Badge, ButtonLink, Card, Empty, PageHead, tab, Table } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { pageNumber } from "@/lib/platform/contracts/access";
import { ACCOUNTS_A_PAGE, accountRows, accountStates, getAccess } from "@/lib/platform/me/access";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Model accounts" };
const names = { all: "Everyone", none: "No account", invited: "Invited", open: "Can sign in" };

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { org, role } = await pageMember((await params).org, "write");
  const asked = await searchParams;
  const state = accountStates.find((one) => one === asked.state) ?? "all";
  const page = pageNumber(asked.page);
  const [{ rows, counts }, access] = await Promise.all([accountRows(org.id, state, page), getAccess(org.id)]);
  const base = `/studio/${org.handle}/models`;
  return (
    <>
      <PageHead title="Model accounts" note="Who can sign in to see their own work and answer you."><ButtonLink href={`${base}/updates`} look="quiet">Sent by models</ButtonLink><ButtonLink href={base} look="quiet">All models</ButtonLink></PageHead>
      <div className="grid gap-5">
        {can(role, "money") && (
          <Card title="What they can see">
            <SaveForm path={`${org.handle}/models/access`} method="PUT" button="Save" className="grid gap-3">
              <label className="flex min-h-11 items-center gap-2.5"><input type="checkbox" name="pay" defaultChecked={access.pay} className="size-5 flex-none accent-ink" />What they’ve earned, your commission, and what they’ve been paid</label>
              <p className="max-w-[68ch] text-soft">This is the same as their statement in Money, for every model with an account. Everyone always sees their jobs, castings and dates. Nobody sees another model’s pay, or your notes.</p>
            </SaveForm>
          </Card>
        )}
        <section>
          <nav aria-label="Which models" className="mb-4 flex flex-wrap gap-1">{accountStates.map((one) => <Link key={one} href={`${base}/accounts?state=${one}`} aria-current={one === state ? "page" : undefined} className={tab}>{`${names[one]} (${counts[one]})`}</Link>)}</nav>
          {rows.length ? (
            <Table label="Model accounts" head={["Model", "Account", "Last looked"]}>
              {rows.map((row) => <tr key={row.id}><td><Link href={`${base}/${row.id}`} className="font-semibold wrap-anywhere underline underline-offset-4">{row.name}</Link></td><td><Badge tone={row.accounts ? "good" : row.invites ? "warn" : "plain"}>{row.accounts ? (row.accounts > 1 ? `${row.accounts} people can sign in` : "Can sign in") : row.invites ? "Invited" : "None"}</Badge></td><td className="whitespace-nowrap">{row.seen_at ? shortDay(new Date(row.seen_at).toISOString().slice(0, 10)) : "–"}</td></tr>)}
            </Table>
          ) : <Empty>{state === "none" ? "Every model has an account or an invite." : "Nobody here. Open a model and invite them under “Their account”."}</Empty>}
          <Pages page={page} total={counts[state]} size={ACCOUNTS_A_PAGE} to={toPage(`${base}/accounts`, { state })} />
        </section>
      </div>
    </>
  );
}
