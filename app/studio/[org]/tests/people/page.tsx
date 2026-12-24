import { Fold, Press, SaveForm } from "@/components/studio/save-form";
import { CreativeFields } from "@/components/studio/tests/fields";
import { Badge, ButtonLink, Card, Empty, PageHead } from "@/components/studio/ui";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";
import { listCreatives } from "@/lib/platform/tests/creatives";
import { craftNames } from "@/lib/platform/tests/words";

export const metadata = { title: "Photographers and others" };
const link = "underline underline-offset-4 wrap-anywhere";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const member = await pageMember((await params).org);
  const { org, role } = member;
  const people = await listCreatives(member);
  const canWrite = can(role, "write");
  return (
    <>
      <PageHead title="Photographers and others" note="The people you make test shoots with."><ButtonLink look="quiet" href={`/studio/${org.handle}/tests`}>Test shoots</ButtonLink></PageHead>
      <div className="grid gap-5">
        {canWrite && <Card title="Add someone"><SaveForm path={`${org.handle}/creatives`} button="Add"><CreativeFields /></SaveForm></Card>}
        {people.length ? (
          <Card>
            <ul>
              {people.map((person) => (
                <li key={person.id} className="border-t border-line py-4 first:border-0">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><b className="font-semibold wrap-anywhere">{person.name}</b><Badge>{craftNames[person.craft]}</Badge><span className="text-soft">{[person.city, person.shoots && (person.shoots === 1 ? "1 test done" : `${person.shoots} tests done`)].filter(Boolean).join(", ")}</span></div>
                  <p className="flex flex-wrap gap-x-4">{person.email && <a href={`mailto:${person.email}`} className={link}>{person.email}</a>}{person.phone && <a href={`tel:${person.phone.replace(/[^\d+]/g, "")}`} className={link}>{person.phone}</a>}{person.link && <a href={person.link} target="_blank" rel="noreferrer nofollow" className={link}>{person.link}</a>}</p>
                  {person.notes && <p className="wrap-anywhere whitespace-pre-line text-soft">{person.notes}</p>}
                  {canWrite && <div className="flex flex-wrap items-start gap-x-4"><Fold title="Change"><SaveForm path={`${org.handle}/creatives/${person.id}`} method="PUT" button="Save"><CreativeFields person={person} /></SaveForm></Fold><Press path={`${org.handle}/creatives/${person.id}`} about={person.name} ask={`Delete ${person.name}? They come off their test shoots too.`}>Delete</Press></div>}
                </li>
              ))}
            </ul>
          </Card>
        ) : <Empty><p>Nobody yet.</p></Empty>}
      </div>
    </>
  );
}
