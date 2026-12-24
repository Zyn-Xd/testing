import Link from "next/link";
import { Calls } from "@/components/studio/castings/calls";
import { CastingActions } from "@/components/studio/castings/casting-actions";
import { Notes } from "@/components/studio/castings/notes";
import { RolePeople } from "@/components/studio/castings/role-people";
import { Slots } from "@/components/studio/castings/slots";
import { Badge, ButtonLink, Card, Empty, PageHead } from "@/components/studio/ui";
import { dayName } from "@/lib/format";
import { callsOf } from "@/lib/platform/castings/calls";
import { castingDetail } from "@/lib/platform/castings/castings";
import { daysText, found } from "@/lib/platform/castings/pages";
import { canBook, dayIn, statusNames } from "@/lib/platform/castings/rules";
import { listCore } from "@/lib/platform/core";
import { facesOf } from "@/lib/platform/models/faces";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { loadLiveSite } from "@/lib/platform/site/public";
import { recordTitle } from "@/lib/platform/tab";

export const generateMetadata = recordTitle("castings", "Casting");

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const { org, role, user } = await pageMember(handle);
  const [{ casting, roles, people, notes, slots, packages }, allModels] = await Promise.all([found(castingDetail(org.id, id)), listCore("models", org.id)]);
  const canWrite = can(role, "write");
  const models = canWrite ? allModels.filter((m) => m.status === "active").map(({ id, name }) => ({ id, name })) : [];
  const faces = await facesOf(org, [...models, ...people.map((p) => ({ id: p.model_id }))].map((m) => m.id));
  const manage = can(role, "manage");
  const [calls, site] = manage ? await Promise.all([callsOf(org.id, casting.id), loadLiveSite(org.handle)]) : [[], null];
  const path = `${org.handle}/castings/${casting.id}`;
  const base = `/studio/${org.handle}/castings`;
  const roleNames = new Map(roles.map((r) => [r.id, r.name]));
  const facts = [["Client", casting.client_name], ["Shoot", daysText(casting.shoot_from, casting.shoot_to)], ["Location", casting.location], ["Deadline", casting.deadline && dayName(casting.deadline)]];
  return (
    <>
      <p className="mb-3"><Link href={base} className="font-semibold underline underline-offset-4">All castings</Link></p>
      <PageHead title={casting.title}>
        <Badge tone={casting.status === "open" ? "good" : "plain"}>{statusNames[casting.status]}</Badge>
        {people.length > 0 && <ButtonLink look="quiet" small href={`/api/studio/${org.handle}/castings/${casting.id}/export`} download>Download as a spreadsheet</ButtonLink>}
      </PageHead>
      {casting.job_id && <p className="mb-5 font-semibold">The people chosen here are now a booking enquiry called “{casting.job_title}”.</p>}
      {canWrite && <CastingActions handle={org.handle} casting={casting} bookable={canBook(casting.status, casting.job_id !== null, people.filter((p) => p.stage === "chosen").length)} />}
      <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="grid gap-5">
          <Card title="Brief">
            <dl className="grid gap-3 sm:grid-cols-2">{facts.map(([name, value]) => <div key={name}><dt className="text-[15px] text-soft">{name}</dt><dd>{value || "Not set"}</dd></div>)}</dl>
            {casting.brief && <p className="mt-4 whitespace-pre-line wrap-anywhere">{casting.brief}</p>}
          </Card>
          {roles.map((r) => <RolePeople key={r.id} path={path} status={casting.status} role={r} people={people.filter((p) => p.role_id === r.id)} models={models} faces={faces} canWrite={canWrite} me={user.id} />)}
          {!roles.length && <Empty><p>No roles yet.{canWrite && " Use Edit to add who the client is looking for."}</p></Empty>}
        </div>
        <div className="grid gap-5">
          <Slots path={path} status={casting.status} slots={slots} people={people} faces={faces} roles={roles} canWrite={canWrite} />
          <Card title="Packages">
            {packages.length ? <ul>{packages.map((p) => <li key={p.id}><Link href={`${base}/packages/${p.id}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">{p.title}</Link></li>)}</ul> : <p className="text-soft">None yet. A package shows a client these models and collects their answers.</p>}
            {canWrite && <ButtonLink small look="quiet" className="mt-4" href={`${base}/packages/new?casting=${casting.id}`}>Make a package</ButtonLink>}
          </Card>
          {manage && <Calls path={path} roles={roles} calls={calls} status={casting.status} today={dayIn(org.timezone, Date.now())} live={site !== null} french={site?.doc.settings.french ?? false} />}
          <Notes
            path={path}
            canWrite={canWrite}
            people={people.map((p) => ({ id: p.id, name: `${p.name} (${roleNames.get(p.role_id)})` }))}
            notes={notes.map((note) => ({ ...note, when: dayName(dayIn(org.timezone, note.created_at), "en", "short"), mine: canWrite && (note.user_id === user.id || can(role, "manage")) }))}
          />
        </div>
      </div>
    </>
  );
}
