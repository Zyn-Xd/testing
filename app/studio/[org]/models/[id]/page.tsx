import type { ReactNode } from "react";
import { BranchPick } from "@/components/studio/branches";
import { AboutCard } from "@/components/studio/models/about";
import { AccountsCard } from "@/components/studio/models/accounts";
import { ModelBadges } from "@/components/studio/models/badges";
import { ChecksCard } from "@/components/studio/models/checks";
import { Erase } from "@/components/studio/erase";
import { Comments } from "@/components/studio/comments";
import { Files } from "@/components/studio/files";
import { LinkMaker } from "@/components/studio/link-maker";
import { DatesCard } from "@/components/studio/models/dates";
import { MeasurementsCard } from "@/components/studio/models/measurements";
import { PhotoBooks } from "@/components/studio/models/photos";
import { StatusButtons } from "@/components/studio/models/status-buttons";
import { Badge, ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { dayName } from "@/lib/format";
import { addDays } from "@/lib/platform/bookings/days";
import { listBranches } from "@/lib/platform/branches";
import { talkAbout } from "@/lib/platform/comments";
import { listFiles } from "@/lib/platform/files/files";
import { listAccounts } from "@/lib/platform/me/accounts";
import { can } from "@/lib/platform/permissions";
import { modelAbout } from "@/lib/platform/models/about";
import { modelChecks } from "@/lib/platform/models/checks";
import { modelLinks } from "@/lib/platform/models/own-page";
import { todayIn } from "@/lib/platform/models/rules";
import { loadModel } from "./load";
import { recordTitle } from "@/lib/platform/tab";

export const generateMetadata = recordTitle("models", "Model");

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { member, model } = await loadModel(params);
  const { handle, timezone } = member.org;
  const own = model.private;
  const canWrite = own !== null;
  const path = `${handle}/models/${model.id}`;
  const today = todayIn(timezone);
  const [talk, branches] = await Promise.all([talkAbout(member, "model", model.id), listBranches(member.org.id)]);
  const [links, files, words, checks, access] = canWrite ? await Promise.all([modelLinks(member, model.id), listFiles(member, "model", model.id), modelAbout(member.org.id, model.id), modelChecks(member.org.id, model.id), listAccounts(member.org.id, model.id)]) : [[], [], null, [], null];
  const labels = (list: string[]) => (list.length ? <span className="flex flex-wrap gap-1.5">{list.map((label) => <Badge key={label}>{label}</Badge>)}</span> : null);

  return (
    <>
      <PageHead title={model.name} note={[model.pronouns, model.city].filter(Boolean).join(", ") || undefined}>
        <ButtonLink href={`/studio/${path}/card`} look="quiet">Comp card</ButtonLink>
        <ButtonLink href={`/studio/${path}/past`} look="quiet">Earlier work</ButtonLink>
        {canWrite && <ButtonLink href={`/studio/${handle}/training/models/${model.id}`} look="quiet">Training and plan</ButtonLink>}
        {can(member.role, "money") && <ButtonLink href={`/studio/${path}/consents`} look="quiet">Image permissions</ButtonLink>}
        {canWrite && <ButtonLink href={`/studio/${member.org.handle}/messages/write?model=${model.id}`} look="quiet">Write a message</ButtonLink>}
        {canWrite && <ButtonLink href={`/studio/${path}/edit`}>Edit details</ButtonLink>}
      </PageHead>
      <div className="mb-4"><ModelBadges status={model.status} minor={model.minor} /></div>
      {canWrite && <StatusButtons path={path} name={model.name} status={model.status} bookings={model.bookings.length} />}
      {canWrite && branches.length > 0 && <div className="mb-5"><BranchPick handle={handle} kind="models" id={model.id} now={model.branchId} branches={branches} /></div>}
      <div className="grid gap-5">
        <Card title="Details">
          <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
            {own && (
              <>
                <Fact name="Email">{own.email && <a href={`mailto:${own.email}`} className="underline">{own.email}</a>}</Fact>
                <Fact name="Phone">{own.phone && <a href={`tel:${own.phone.replace(/[^\d+]/g, "")}`} className="underline">{own.phone}</a>}</Fact>
                <Fact name="Date of birth">{own.bornOn ? dayName(own.bornOn) : "Not known, so we can’t tell if they’re under 18"}</Fact>
              </>
            )}
            {!canWrite && <Fact name="Branch">{branches.find(({ id }) => id === model.branchId)?.name}</Fact>}
            <Fact name="Languages">{model.languages}</Fact>
            <Fact name="Tags">{labels(model.tags)}</Fact>
            <Fact name="Skills">{labels(model.skills)}</Fact>
            {own && <Fact name="Notes" wide>{own.notes}</Fact>}
          </dl>
        </Card>
        <MeasurementsCard path={path} list={model.measurements} today={today} canWrite={canWrite} />
        <DatesCard path={path} dates={model.dates} bookings={model.bookings} today={today} canWrite={canWrite} />
        {canWrite && <ChecksCard path={path} checks={checks} minor={model.minor} today={today} />}
        {canWrite && <Files handle={handle} about="model" record={model.id} files={files} today={today} canMoney={can(member.role, "money")} />}
        {access && model.status !== "archived" && <AccountsCard path={path} name={model.name} email={own?.email ?? ""} minor={model.minor} {...access} />}
        {canWrite && model.status !== "archived" && (
          <Card title="Their page by link">
            <LinkMaker path={`${path}/links`} links={links} today={today} suggested={addDays(today, 180)} warning={`${model.name} can’t open their page with it any more.`}>
              <p>If they’d rather not have an account: a private page for {model.name} that opens with a link. It shows their options and confirmed work, and lets them add days they can’t work. It has none of your notes, and no fees except in a deal memo you write for them.</p>
            </LinkMaker>
          </Card>
        )}
        {words && <AboutCard path={path} about={words} year={Number(today.slice(0, 4))} />}
        <Comments {...talk} handle={handle} about="model" record={model.id} me={member.user.id} timezone={timezone} canWrite={canWrite} canManage={can(member.role, "manage")} />
        <PhotoBooks handle={handle} modelId={model.id} name={model.name} photos={model.photos} coverId={model.coverId} canWrite={canWrite} />
      </div>
      {model.status === "archived" && can(member.role, "manage") && <Erase handle={handle} kind="models" id={model.id} name={model.name} />}
    </>
  );
}
const Fact = ({ name, wide, children }: { name: string; wide?: boolean; children: ReactNode }) => <div className={wide ? "sm:col-span-2" : undefined}><dt className="text-soft">{name}</dt><dd className="font-semibold wrap-anywhere whitespace-pre-line">{children || "–"}</dd></div>;
