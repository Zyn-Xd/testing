import Link from "next/link";
import { Pages, toPage } from "@/components/studio/pages";
import { Fold, SaveForm } from "@/components/studio/save-form";
import { ShootFields } from "@/components/studio/tests/fields";
import { Badge, ButtonLink, Card, Empty, PageHead, tab } from "@/components/studio/ui";
import { shortDay, todayIn } from "@/lib/platform/bookings/days";
import { listCore } from "@/lib/platform/core";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { listCreatives } from "@/lib/platform/tests/creatives";
import { listShoots } from "@/lib/platform/tests/shoots";
import { stillOpen } from "@/lib/platform/tests/words";

export const metadata = { title: "Test shoots" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org);
  const { org, role } = member;
  const asked = await searchParams;
  const earlier = asked.show === "earlier";
  const page = Math.min(Math.max(Math.trunc(Number(asked.page)) || 1, 1), 1000);
  const canWrite = can(role, "write");
  const [{ shoots, more }, models, people] = await Promise.all([listShoots(member, earlier, page), canWrite ? listCore("models", org.id) : [], canWrite ? listCreatives(member) : []]);
  const base = `/studio/${org.handle}/tests`;
  const today = todayIn(org.timezone);
  return (
    <>
      <PageHead title="Test shoots" note="Pictures made to build a model’s portfolio. Nobody is charged for them here."><ButtonLink look="quiet" href={`${base}/people`}>Photographers and others</ButtonLink></PageHead>
      <nav aria-label="Which ones" className="mb-5 flex gap-1"><Link href={base} aria-current={earlier ? undefined : "page"} className={tab}>Coming up</Link><Link href={`${base}?show=earlier`} aria-current={earlier ? "page" : undefined} className={tab}>Earlier</Link></nav>
      <div className="grid gap-5">
        {shoots.length ? (
          <ul className="grid gap-4 md:grid-cols-2">
            {shoots.map((shoot) => {
              const open = stillOpen(shoot);
              const late = shoot.status !== "cancelled" && !shoot.pictures_in && shoot.pictures_due !== null && shoot.pictures_due < today;
              return (
                <li key={shoot.id}>
                  <Card className="h-full">
                    <h2 className="text-2xl wrap-anywhere"><Link href={`${base}/${shoot.id}`} className="underline decoration-line underline-offset-4 hover:decoration-current">{shoot.title}</Link></h2>
                    <p className="mt-1 font-semibold">{shortDay(shoot.day)}{shoot.call_time && ` at ${shoot.call_time}`}</p>
                    <p className="mt-1 wrap-anywhere text-soft">{[...shoot.models, ...shoot.people].map(({ name }) => name).join(", ") || "Nobody chosen yet"}</p>
                    <div className="mt-3 flex flex-wrap gap-2">{shoot.status === "cancelled" && <Badge tone="bad">Cancelled</Badge>}{open.length > 0 && <Badge tone="warn">{open.length === 1 ? "1 thing" : `${open.length} things`} to settle</Badge>}{shoot.pictures_in && <Badge tone="good">Pictures are in</Badge>}{late && <Badge tone="bad">Pictures are late</Badge>}</div>
                  </Card>
                </li>
              );
            })}
          </ul>
        ) : <Empty><p>{earlier ? "No earlier test shoots." : "No test shoots planned."}</p></Empty>}
        <Pages page={page} more={more} to={toPage(base, earlier ? { show: "earlier" } : {})} />
        {canWrite && <Card><Fold title="Plan a test shoot"><SaveForm path={`${org.handle}/tests`} button="Plan it" lists={["models", "people"]} then={`${base}/:id`}><ShootFields models={models} people={people} /></SaveForm></Fold></Card>}
      </div>
    </>
  );
}
