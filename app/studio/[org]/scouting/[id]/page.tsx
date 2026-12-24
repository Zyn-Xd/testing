import { Pick } from "@/components/studio/pick";
import { Press, SaveForm } from "@/components/studio/save-form";
import { ScoutedFields } from "@/components/studio/scouting/fields";
import { Area, Badge, ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { orMissing } from "@/lib/platform/bookings/missing";
import { getScouted } from "@/lib/platform/scouting/scouting";
import { movable, stageNames } from "@/lib/platform/scouting/stages";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Someone you scouted" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const member = await pageMember(handle, "write");
  const { org } = member;
  const { person, log, minor } = await orMissing(getScouted(member, id));
  const api = `${org.handle}/scouting/${person.id}`;
  const base = `/studio/${org.handle}`;
  const when = new Intl.DateTimeFormat("en-GB", { timeZone: org.timezone, day: "numeric", month: "short", year: "numeric" });
  return (
    <>
      <PageHead title={person.name} note={[person.city, person.found_at && `seen at ${person.found_at}`, person.found_by && `by ${person.found_by}`].filter(Boolean).join(", ") || undefined}><ButtonLink look="quiet" href={`${base}/scouting?stage=${person.stage}`}>Back to the list</ButtonLink></PageHead>
      <div className="mb-5 flex flex-wrap items-center gap-2"><Badge tone={person.stage === "signed" ? "good" : person.stage === "passed" ? "bad" : "plain"}>{stageNames[person.stage]}</Badge>{minor && <Badge tone="warn">Under 18</Badge>}{!person.born_on && <Badge tone="warn">Age not known</Badge>}{person.next_on && <span>Next: {person.next_what || "a step"} by {shortDay(person.next_on)}</span>}</div>
      <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="grid gap-5">
          {person.model_id ? <Card title="They’re a model here"><ButtonLink href={`${base}/models/${person.model_id}`}>Open their page</ButtonLink></Card> : (
            <>
              <Card title="Details"><SaveForm path={api} method="PUT" button="Save"><ScoutedFields person={person} /></SaveForm></Card>
              <Card title="Ready to sign?"><p className="mb-3 text-soft">This adds them to your models with what’s written here. A contract is still up to you.</p><Press path={`${api}/sign`} method="POST" ask={`Make ${person.name} a model?`} then={`${base}/models/:id`}>Make them a model</Press></Card>
            </>
          )}
          <div><Press path={api} ask={`Delete ${person.name} from scouting? Everything written here goes too.`} then={`${base}/scouting`}>Delete them from scouting</Press></div>
        </div>
        <Card title="What’s happened">
          {!person.model_id && <SaveForm key={person.stage} path={`${api}/move`} button="Save" className="mb-5 grid gap-4"><Pick label="Step" name="stage" defaultValue={person.stage} options={movable.map((name) => [name, stageNames[name]] as const)} /><Area label="What happened" name="said" rows={3} maxLength={1000} /></SaveForm>}
          {log.length ? <ol>{log.map((line) => <li key={line.id} className="border-t border-line py-3"><p className="wrap-anywhere whitespace-pre-line">{line.said}</p><p className="text-sm text-soft">{line.said_by}, {when.format(line.created_at)}</p></li>)}</ol> : <p className="text-soft">Nothing yet.</p>}
        </Card>
      </div>
    </>
  );
}
