import { Pages, toPage } from "@/components/studio/pages";
import type { Metadata } from "next";
import { ContractText } from "@/components/studio/contracts/contract-text";
import { Note, SubMenu } from "@/components/studio/contracts/parts";
import { ArchiveButton, StarterButton } from "@/components/studio/contracts/template-form";
import { Badge, Button, ButtonLink, Card, Empty, Input, PageHead, Table, TextLink } from "@/components/studio/ui";
import { pageNumber } from "@/lib/platform/contracts/access";
import { timeText } from "@/lib/platform/contracts/dates";
import { starters } from "@/lib/platform/contracts/starters";
import { listTemplates } from "@/lib/platform/contracts/templates";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Contract templates" };

export default async function Page({ params, searchParams }: { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const member = await pageMember((await params).org);
  const { handle, timezone } = member.org;
  const query = await searchParams;
  const search = typeof query.q === "string" ? query.q.trim().slice(0, 100) : "";
  const archived = query.archived === "1";
  const page = pageNumber(query.page);
  const { templates, more } = await listTemplates(member, { search, archived, page });
  const [base, write] = [`/studio/${handle}/contracts`, can(member.role, "write")];
  const path = `${base}/templates`;
  return (
    <>
      <PageHead title="Templates">{write && <ButtonLink href={`${path}/new`} look="red">Write a template</ButtonLink>}</PageHead>
      <SubMenu base={base} open="templates" />
      <form className="mb-6 flex flex-wrap items-end gap-3">
        <Input label="Search" name="q" type="search" defaultValue={search} maxLength={100} className="flex-1 basis-56" />
        {archived && <input type="hidden" name="archived" value="1" />}
        <Button type="submit" look="quiet">Show</Button>
        <TextLink href={archived ? path : `${path}?archived=1`}>{archived ? "Templates in use" : "Templates put away"}</TextLink>
      </form>
      {templates.length ? (
        <Table label="Templates" head={["Template", "Version", "Changed", ...(write ? ["Actions"] : [])]}>
          {templates.map((t) => (
            <tr key={t.id}>
              <td><TextLink href={`${path}/${t.id}`} className="min-w-40">{t.name}</TextLink> {t.starter && <Badge tone="warn">Starting text</Badge>} {t.fees && <Badge>Fees</Badge>}</td>
              <td>{t.version}</td>
              <td className="whitespace-nowrap">{timeText(t.updatedAt, timezone)}</td>
              {write && <td><div className="flex flex-wrap gap-x-3">{!archived && <TextLink href={`${base}/new?template=${t.id}`} aria-label={`Make a contract from ${t.name}`}>Use</TextLink>}<ArchiveButton handle={handle} id={t.id} archived={t.archived} /></div></td>}
            </tr>
          ))}
        </Table>
      ) : <Empty><p>{search ? "No template has that name." : archived ? "You haven’t put any templates away." : "No templates yet. Start with one below, or write your own."}</p></Empty>}
      <Pages to={toPage(path, { q: search, archived: archived ? "1" : "" })} page={page} more={more} />
      {write && !archived && (
        <Card title="Starting texts" className="mt-8">
          <Note>These are plain examples to build on. They aren’t legal advice, and the law differs between countries. Ask a lawyer to check your version before anyone signs it.</Note>
          <ul className="mt-5 grid gap-4 md:grid-cols-2">
            {starters.map((s) => (
              <li key={s.key} className="grid content-start gap-3 rounded-[20px] bg-card p-5">
                <h3>{s.name}</h3>
                <p>{s.about}</p>
                <details><summary className="min-h-11 content-center font-semibold underline underline-offset-4">Read it</summary><ContractText text={s.body} className="my-3" /></details>
                <StarterButton handle={handle} starter={s.key} name={s.name} />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
