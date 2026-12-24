import Link from "next/link";
import { Pages, toPage } from "@/components/studio/pages";
import { Fold, SaveForm } from "@/components/studio/save-form";
import { ScoutedFields } from "@/components/studio/scouting/fields";
import { Badge, Button, Card, Empty, Input, PageHead, tab } from "@/components/studio/ui";
import { shortDay, todayIn } from "@/lib/platform/bookings/days";
import { countStages, listScouted } from "@/lib/platform/scouting/scouting";
import { stageNames, stages } from "@/lib/platform/scouting/stages";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Scouting" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ params, searchParams }: Props) {
  const { org, user } = await pageMember((await params).org, "write");
  const asked = await searchParams;
  const stage = stages.find((name) => name === asked.stage) ?? "spotted";
  const words = typeof asked.words === "string" ? asked.words.trim().slice(0, 80) : "";
  const page = Math.min(Math.max(Math.trunc(Number(asked.page)) || 1, 1), 1000);
  const [{ people, more }, counts] = await Promise.all([listScouted(org.id, stage, page, words), countStages(org.id)]);
  const base = `/studio/${org.handle}/scouting`;
  const today = todayIn(org.timezone);
  const query = { stage, ...(words && { words }) };
  return (
    <>
      <PageHead title="Scouting" note="People you’ve noticed, from first sight to signing." />
      <nav aria-label="Steps" className="mb-5 flex flex-wrap gap-1">{stages.map((name) => <Link key={name} href={`${base}?stage=${name}`} aria-current={name === stage ? "page" : undefined} className={tab}>{stageNames[name]}{counts[name] ? ` (${counts[name]})` : ""}</Link>)}</nav>
      <form className="mb-5 flex flex-wrap items-end gap-3"><input type="hidden" name="stage" value={stage} /><Input label="Name, city or place" name="words" maxLength={80} defaultValue={words} /><Button type="submit" small look="quiet">Find</Button></form>
      <div className="grid gap-5">
        {people.length ? (
          <Card>
            <ul>
              {people.map((person) => (
                <li key={person.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line py-3 first:border-0">
                  <Link href={`${base}/${person.id}`} className="font-semibold wrap-anywhere underline underline-offset-4">{person.name}</Link>
                  <span className="mr-auto wrap-anywhere text-soft">{[person.city, person.found_at].filter(Boolean).join(", ")}</span>
                  {person.next_on && <Badge tone={person.next_on < today ? "bad" : person.next_on === today ? "warn" : "plain"}>{person.next_what || "Next step"}, {shortDay(person.next_on)}</Badge>}
                </li>
              ))}
            </ul>
          </Card>
        ) : <Empty><p>{words ? "Nobody matches that at this step." : "Nobody at this step."}</p></Empty>}
        <Pages page={page} more={more} to={toPage(base, query)} />
        <Card><Fold title="Add someone"><SaveForm path={`${org.handle}/scouting`} button="Add them" then={`${base}/:id`}><ScoutedFields finder={user.name} /></SaveForm></Fold><p className="text-soft">Only keep what you need, and delete people you won’t go ahead with. If someone is under 18, speak to a parent or guardian first.</p></Card>
      </div>
    </>
  );
}
