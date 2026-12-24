import { notFound } from "next/navigation";
import { Builder } from "@/components/studio/reports/builder";
import { Result } from "@/components/studio/reports/result";
import { SaveForm } from "@/components/studio/save-form";
import { PrintButton } from "@/components/studio/print-button";
import { ButtonLink, Card, Input, PageHead, Problem } from "@/components/studio/ui";
import { orMissing } from "@/lib/platform/bookings/missing";
import { listBranches } from "@/lib/platform/branches";
import { listCore } from "@/lib/platform/core";
import { can } from "@/lib/platform/permissions";
import { filterWords, getOwn, labelsIn } from "@/lib/platform/reports/own";
import { ROWS_SHOWN, runReport } from "@/lib/platform/reports/run";
import { readSpec, specQuery } from "@/lib/platform/reports/spec";
import { pageMember } from "@/lib/platform/session";
import { Refuse } from "@/lib/server/http";

export const metadata = { title: "Make a report" };
type Props = { params: Promise<{ org: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Everything chosen is in the address. With ?id= it changes a saved report. */
export default async function Page({ params, searchParams }: Props) {
  const member = await pageMember((await params).org);
  const { org, role } = member;
  const asked = await searchParams;
  const query = new URLSearchParams(Object.entries(asked).flatMap(([name, value]) => (Array.isArray(value) ? value : [value ?? ""]).map((one) => [name, one])));
  const money = can(role, "money");
  const saved = query.get("id") ? await orMissing(getOwn(member, query.get("id")!)) : null;
  if (saved && !saved.mayChange) notFound();
  // Opened from a saved report, with nothing chosen again yet.
  const read = readSpec(saved && !query.has("subject") ? new URLSearchParams(specQuery(saved.spec)) : query, money);
  if (!read) notFound();
  const { spec } = read;
  const [clients, models, branches, labels, about, ran] = await Promise.all([
    listCore("clients", org.id), listCore("models", org.id), listBranches(org.id), labelsIn(org.id, spec.subject === "clients" ? "clients" : "models"), filterWords(org.id, spec),
    runReport(member, spec, ROWS_SHOWN).catch((error: unknown) => { if (error instanceof Refuse) return error.message; throw error; }),
  ]);
  const base = `/studio/${org.handle}/reports/own`;
  const share = (
    <label className="flex min-h-11 items-center gap-2.5 self-end">
      <input type="checkbox" name="shared" defaultChecked={Boolean(saved?.shared)} className="size-5 flex-none accent-ink" />Share it with everyone in the team
    </label>
  );
  return (
    <>
      <PageHead title={saved ? `Change ${saved.name}` : "Make a report"} note="Choose what to look at. Nothing is saved until you give it a name."><ButtonLink href={base} look="quiet" className="print:hidden">Saved reports</ButtonLink></PageHead>
      <Builder path={`${base}/new`} id={saved?.id ?? ""} spec={spec} money={money} lists={{ clients: clients.map(({ id, name }) => ({ id, name })), models: models.map(({ id, name }) => ({ id, name })), branches: branches.map(({ id, name }) => ({ id, name })), labels }} />
      {typeof ran === "string" ? <Problem>{ran}</Problem> : (
        <>
          <Result spec={spec} ran={ran} currency={org.currency} about={about} />
          <div className="mt-6 flex flex-wrap gap-2 print:hidden">
            <ButtonLink look="quiet" href={`/api/studio/${org.handle}/reports/own/run?${specQuery(spec)}`} download>Spreadsheet</ButtonLink>
            <PrintButton quiet />
          </div>
          {can(role, "write") && (
            <Card title={saved ? "Save the changes" : "Save this report"} className="mt-8 max-w-[760px] print:hidden">
              <SaveForm key={specQuery(spec)} path={`${org.handle}/reports/own${saved ? `/${saved.id}` : ""}`} method={saved ? "PUT" : "POST"} button={saved ? "Save changes" : "Save"} then={`${base}/${saved ? saved.id : ":id"}`}>
                <input type="hidden" name="query" value={specQuery(spec)} />
                <Input label="Name" name="name" required maxLength={80} defaultValue={saved?.name} />
                {share}
                <p className="col-span-full text-soft">{`It keeps the choices, not the answers, so it’s up to date each time you open it.${money ? " Colleagues who don’t see fees open a shared one without the amounts, but they do read its name." : ""}`}</p>
              </SaveForm>
            </Card>
          )}
        </>
      )}
    </>
  );
}
