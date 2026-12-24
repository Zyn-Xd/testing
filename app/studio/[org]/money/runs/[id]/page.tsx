import Link from "next/link";
import { notFound } from "next/navigation";
import { Figures } from "@/components/studio/money/parts";
import { PrintStyle } from "@/components/studio/money/print";
import { MarkPaid } from "@/components/studio/money/run-actions";
import { freshText } from "@/components/studio/money/run-choices";
import { PrintButton } from "@/components/studio/print-button";
import { Press } from "@/components/studio/save-form";
import { Badge, ButtonLink, Card, PageHead, Table } from "@/components/studio/ui";
import { shortDay } from "@/lib/platform/bookings/days";
import { moneyText } from "@/lib/platform/money";
import { getApproval, standing, standingWords } from "@/lib/platform/money/approval";
import { isFresh, maskText } from "@/lib/platform/money/bank-rules";
import { getRun, type Run, type RunLine } from "@/lib/platform/money/pay-runs";
import { todayFor } from "@/lib/platform/money/settings";
import { pageMember } from "@/lib/platform/session";
import { Refuse } from "@/lib/server/http";

export const metadata = { title: "Pay run" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const { org, user } = await pageMember(handle, "money");
  const [{ run, lines }, { needed }] = await Promise.all([getRun(org.id, id).catch((error) => (error instanceof Refuse ? notFound() : Promise.reject(error))), getApproval(org.id)]);
  const money = (amount: number) => moneyText(amount, org.currency);
  const total = lines.reduce((sum, line) => sum + line.amount, 0);
  const draft = run.state === "draft";
  const now = Date.now();
  const stands = draft && needed ? standing(run, lines) : null;
  const held = stands !== null && stands !== "approved";
  const when = new Intl.DateTimeFormat("en-GB", { timeZone: org.timezone, day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  // Marking a run as paid makes one more version, so its approval is for the one before.
  const approved = run.approved_at !== null && (draft ? stands === "approved" : run.approved_version === run.version - 1) ? `Approved by ${run.approver ?? "someone who has left"}, ${when.format(run.approved_at)}.` : null;
  const checks = draft ? lines.flatMap((line) => warningsFor(line, run, now, money).map((text) => ({ id: line.id, name: line.model_name, text }))) : [];
  const short = lines.some((line) => line.amount > line.owed);
  const path = `${org.handle}/money/runs/${run.id}`;
  const missing = lines.filter((line) => !line.bank).length;
  const about = `${lines.length === 1 ? "1 payment" : `${lines.length} payments`} of ${money(total)} in all`;
  return (
    <>
      <PageHead title={run.reference} note={draft ? "A draft. Check it, pay it at your bank, then mark it as paid." : `Paid ${shortDay(run.paid_on!)}`}>
        <Badge tone={draft ? "plain" : "good"}>{run.state}</Badge>
        {draft && <ButtonLink href={`/studio/${path}/edit`} look="quiet" small>Change it</ButtonLink>}
        <PrintButton quiet small />
      </PageHead>
      <PrintStyle />
      {checks.length > 0 && (
        <section className="mb-5 rounded-[14px] border border-error p-5">
          <h2 className="mb-2 text-2xl">Look at these first</h2>
          <ul className="grid gap-1">{checks.map((check) => <li key={check.id + check.text} className="wrap-anywhere">{`${check.name}: ${check.text}`}</li>)}</ul>
        </section>
      )}
      <article id="paper" className="mb-5 grid gap-5">
        <p className="hidden font-semibold print:block">{`${org.name}, ${run.reference}${draft ? " (draft)" : `, paid ${shortDay(run.paid_on!)}`}`}</p>
        <Figures items={[{ name: "Models", value: lines.length }, { name: "Total", value: money(total) }]} />
        {lines.length > 0 ? (
          <Table label="Who is paid" head={["Model", "Amount", "Paid to", ...(draft ? ["Owed now"] : ["Recorded"])]}>
            {lines.map((line) => (
              <tr key={line.id}>
                <td className="min-w-36 wrap-anywhere">{line.model_id ? <Link href={`/studio/${org.handle}/money/models/${line.model_id}`} className="font-semibold underline underline-offset-4">{line.model_name}</Link> : line.model_name}</td>
                <td className="font-semibold tabular-nums">{money(line.amount)}</td>
                <td className="min-w-44 wrap-anywhere">{line.bank ? <>{line.bank.holder}<span className="block text-soft">{maskText(line.bank)}</span></> : <span className="text-soft">No bank details</span>}</td>
                <td className="tabular-nums">{draft ? money(line.owed) : line.payout_id ? "Yes" : "Deleted since"}</td>
              </tr>
            ))}
          </Table>
        ) : <p>Nobody is left on this run. Change it or delete it.</p>}
        {!draft && <p className="text-soft">Bank details are the ones saved now, which may have changed since this was paid.</p>}
      </article>
      {approved && !stands && <p className="mb-5">{approved}</p>}
      {stands && lines.length > 0 && (
        <Card title="A second person" className="mb-5">
          <p>{approved ?? standingWords[stands]}</p>
          <p className="mb-3 text-soft">{run.saved_by ? `${run.saved_by === user.id ? "You" : (run.saver ?? "Someone who has left")} saved it last.` : "It was saved before runs needed approving. Open it and press Save first."}</p>
          {held && run.saved_by === user.id && <p className="font-semibold">Someone else who sees money has to approve it. It’s on their To do list.</p>}
          {held && run.saved_by && run.saved_by !== user.id && <Press path={`${path}/approve`} method="POST" body={{ version: run.version }} ask={`Approve ${about}? Check each person’s bank details with them if they’re new.`} about={run.reference}>Approve this run</Press>}
          {!held && <Press path={`${path}/approve`} ask="Take the approval back? It can’t be paid until someone approves it again." about={run.reference}>Take the approval back</Press>}
        </Card>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        {lines.length > 0 && (
          <Card title="For your bank">
            <p className="mb-4">A spreadsheet with full account numbers and amounts. Taking it is written in the history. Delete it once you’ve used it.</p>
            {missing > 0 && <p className="mb-4 font-semibold">{missing === 1 ? "1 model has no bank details, so their row is missing them." : `${missing} models have no bank details, so their rows are missing them.`}</p>}
            {held ? <p className="font-semibold">You can download it once a second person has approved this run.</p> : <ButtonLink href={`/api/studio/${path}/export`} download look="quiet">Download the spreadsheet</ButtonLink>}
            <p className="mt-4 text-soft">Give your bank the file as it is. If you open and save it in Excel, it can drop zeros at the start of an account number.</p>
          </Card>
        )}
        {draft ? (
          <Card title="Once it’s paid">
            <p className="mb-4">This records a payment to everyone above, or to nobody if one of them can’t be recorded. No money is moved from here.</p>
            {lines.length > 0 && !short && held && <p className="font-semibold">You can mark it as paid once a second person has approved it.</p>}
            {lines.length > 0 && !short && !held && <MarkPaid path={path} version={run.version} today={todayFor(org)} about={about} />}
            {short && <p className="font-semibold">Someone is owed less than this would pay them. Change the run first.</p>}
            <div className="mt-4"><Press path={path} ask="Delete this draft? Nobody was paid from it." about={run.reference} then={`/studio/${org.handle}/money/runs`}>Delete this draft</Press></div>
          </Card>
        ) : (
          <Card title="Marked by mistake?">
            <p className="mb-2">Undoing deletes the payments this recorded and makes it a draft again. It doesn’t bring money back from the bank.</p>
            <Press path={`${path}/undo`} method="POST" body={{ version: run.version }} ask={`Undo this run? It deletes ${about}. Only do this if the money wasn’t sent.`} about={run.reference}>Undo it</Press>
          </Card>
        )}
      </div>
    </>
  );
}

function warningsFor(line: RunLine, run: Run, now: number, money: (amount: number) => string) {
  const { bank } = line;
  return [
    line.amount > line.owed && `is owed ${money(Math.max(line.owed, 0))} now, less than this would pay.`,
    line.amount > line.ready && line.amount <= line.owed && `clients have paid for ${money(line.ready)} of this so far.`,
    !bank && "has no bank details.",
    bank && bank.changed_at > run.updated_at && "the bank details changed after you saved this run.",
    bank && isFresh(bank.changed_at, now) && freshText(bank),
  ].filter((text) => typeof text === "string");
}
