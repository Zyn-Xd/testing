import { Press, SaveForm } from "@/components/studio/save-form";
import { ShootFields } from "@/components/studio/tests/fields";
import { Badge, ButtonLink, Card, PageHead, TextLink } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { orMissing } from "@/lib/platform/bookings/missing";
import { listCore } from "@/lib/platform/core";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { listCreatives } from "@/lib/platform/tests/creatives";
import { getShoot } from "@/lib/platform/tests/shoots";
import { craftNames, shootNames, stillOpen } from "@/lib/platform/tests/words";

export const metadata = { title: "Test shoot" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const member = await pageMember(handle);
  const { org, role } = member;
  const shoot = await orMissing(getShoot(member, id));
  const canWrite = can(role, "write");
  const [models, people] = canWrite ? await Promise.all([listCore("models", org.id), listCreatives(member)]) : [[], []];
  const base = `/studio/${org.handle}`;
  const open = stillOpen(shoot);
  const facts = [["Place", shoot.place], ["Who goes along", shoot.chaperone], ["Pictures can be used for", shoot.use_agreed], ["Models should know", shoot.for_models], ["Pictures due", shoot.pictures_due && shortDay(shoot.pictures_due)], ["Pictures came", shoot.pictures_in && shortDay(shoot.pictures_in)], ["Private notes", shoot.notes]].filter(([, value]) => value);
  return (
    <>
      <PageHead title={shoot.title} note={`${shortDay(shoot.day)}${shoot.call_time ? ` at ${shoot.call_time}` : ""}`}><ButtonLink look="quiet" href={`${base}/tests`}>All test shoots</ButtonLink></PageHead>
      <div className="mb-5"><Badge tone={shoot.status === "done" ? "good" : shoot.status === "cancelled" ? "bad" : "plain"}>{shootNames[shoot.status]}</Badge></div>
      <div className="grid gap-5">
        {open.length > 0 && <Card title="Settle before the day"><ul className="list-disc pl-5">{open.map((line) => <li key={line}>{line}</li>)}</ul></Card>}
        <Card title="Who">
          <ul>
            {shoot.models.map((model) => <li key={model.id} className="flex flex-wrap items-center gap-x-3"><TextLink href={`${base}/models/${model.id}`}>{model.name}</TextLink><span className="text-soft">Model</span>{model.minor && <Badge tone="warn">Under 18</Badge>}</li>)}
            {shoot.people.map((person) => <li key={person.id} className="flex min-h-11 flex-wrap items-center gap-x-3"><b className="font-semibold">{person.name}</b><span className="text-soft">{craftNames[person.craft]}</span></li>)}
          </ul>
          {!shoot.models.length && !shoot.people.length && <p className="text-soft">Nobody yet.</p>}
        </Card>
        {facts.length > 0 && <Card title="The plan"><dl className="grid gap-x-5 gap-y-2 sm:grid-cols-[200px_1fr]">{facts.map(([name, value]) => <div key={name} className="contents"><dt className="text-soft">{name}</dt><dd className="wrap-anywhere whitespace-pre-line">{value}</dd></div>)}</dl></Card>}
        {canWrite && (
          <Card title="Change it">
            <SaveForm path={`${org.handle}/tests/${shoot.id}`} method="PUT" button="Save" lists={["models", "people"]}><ShootFields shoot={shoot} models={models} people={people} /></SaveForm>
            <div className="mt-3"><Press path={`${org.handle}/tests/${shoot.id}`} ask={`Delete ${shoot.title}? You can’t get it back.`} then={`${base}/tests`}>Delete this test shoot</Press></div>
          </Card>
        )}
      </div>
    </>
  );
}
