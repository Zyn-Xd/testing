import { Press } from "@/components/studio/save-form";
import { Badge, ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { getApproval } from "@/lib/platform/money/approval";
import { can } from "@/lib/platform/permissions";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Approving pay runs" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org, role } = await pageMember((await params).org, "money");
  const { needed, people } = await getApproval(org.id);
  const path = `${org.handle}/money/runs/approval`;
  return (
    <>
      <PageHead title="Approving pay runs" note="Two people look before money goes out."><ButtonLink href={`/studio/${org.handle}/money/runs`} look="quiet">All pay runs</ButtonLink></PageHead>
      <Card>
        <p className="mb-4"><Badge tone={needed ? "good" : "plain"}>{needed ? "On" : "Off"}</Badge></p>
        <ul className="mb-4 grid max-w-[68ch] list-disc gap-2 pl-5">
          <li>Whoever saved a run last can’t approve it. Someone else who sees money has to.</li>
          <li>Until then it can’t be marked as paid, and the spreadsheet for your bank can’t be downloaded.</li>
          <li>Changing the run, or anyone’s bank details, takes a new approval.</li>
          <li>Everyone who sees money is told when this is turned on or off.</li>
        </ul>
        <p className="mb-4 max-w-[68ch] text-soft">It covers pay runs. A payment you record by hand on a model’s page isn’t part of it.</p>
        {needed && people < 2 && <p className="mb-4 font-semibold text-error">Only one person here can see money now, so nobody can approve a run. Add another manager, or turn this off.</p>}
        {!needed && people < 2 && <p className="mb-4 font-semibold">You need a second owner or manager before you can turn this on.</p>}
        {can(role, "manage") && (needed || people > 1) && <Press path={path} method="PUT" body={{ needed: !needed }} ask={needed ? "Turn this off? One person can then pay a run alone. The others are told." : undefined}>{needed ? "Turn it off" : "Turn it on"}</Press>}
      </Card>
    </>
  );
}
