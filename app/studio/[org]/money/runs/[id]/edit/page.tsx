import { notFound, redirect } from "next/navigation";
import { choiceOf } from "@/components/studio/money/run-choices";
import { RunForm } from "@/components/studio/money/run-form";
import { ButtonLink, Empty, PageHead } from "@/components/studio/ui";
import { getRun, MOST_LINES, owedModels } from "@/lib/platform/money/pay-runs";
import { pageMember } from "@/lib/platform/session";
import { Refuse } from "@/lib/server/http";

export const metadata = { title: "Change a pay run" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const { org } = await pageMember(handle, "money");
  const { run, lines } = await getRun(org.id, id).catch((error) => (error instanceof Refuse ? notFound() : Promise.reject(error)));
  const back = `/studio/${org.handle}/money/runs/${run.id}`;
  if (run.state !== "draft") redirect(back);
  const { rows, more } = await owedModels(org.id, run.id);
  // Someone who was owed enough when it was saved, but isn't now, starts with what they're owed.
  const start = Object.fromEntries(lines.flatMap((line) => { const now = rows.find((row) => row.id === line.model_id); return now ? [[now.id, Math.min(line.amount, now.owed)]] : []; }));
  const gone = lines.filter((line) => !rows.some((row) => row.id === line.model_id));
  return (
    <>
      <PageHead title="Change a pay run" note={run.reference}><ButtonLink href={back} look="quiet">Back</ButtonLink></PageHead>
      {more && <p className="mb-4">{`These are the first ${MOST_LINES} people who are owed something.`}</p>}
      {gone.length > 0 && <p className="mb-4 font-semibold wrap-anywhere">{`Saving takes off ${gone.map((line) => line.model_name).join(", ")}, who can’t be shown here because nothing is owed to them any more.`}</p>}
      {rows.length ? <RunForm handle={org.handle} currency={org.currency} choices={rows.map(choiceOf(Date.now()))} reference={run.reference} run={{ id: run.id, version: run.version }} start={start} /> : <Empty><p>Nobody is owed anything any more. Delete this run instead.</p></Empty>}
    </>
  );
}
