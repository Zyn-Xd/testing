import Link from "next/link";
import { DeletePackage } from "@/components/studio/castings/delete-package";
import { PackageLinks } from "@/components/studio/castings/package-links";
import { ShortlistYeses } from "@/components/studio/castings/shortlist-yeses";
import { Press } from "@/components/studio/save-form";
import { Badge, ButtonLink, Card, PageHead } from "@/components/studio/ui";
import { dayName } from "@/lib/format";
import { Face } from "@/components/studio/face";
import { photoSrc } from "@/components/studio/models/badges";
import { packageDetail } from "@/lib/platform/castings/packages";
import { found } from "@/lib/platform/castings/pages";
import { answerNames, answers as answerKinds, dayIn, linkState } from "@/lib/platform/castings/rules";
import { publicModels } from "@/lib/platform/models/public";
import { can } from "@/lib/platform/permissions";
import type { PublicModel } from "@/lib/platform/models/types";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Package" };

/** Says what the client's page shows, so nobody has to open the link to check. */
function clientSees(model?: PublicModel) {
  if (!model) return "Archived, so the client doesn’t see them.";
  const { photos, measurements } = model;
  const count = photos.length ? `${photos.length} ${photos.length === 1 ? "photo" : "photos"}` : "no photos yet";
  return `The client sees ${count}${measurements ? " and measurements" : ""}.${model.minor ? " Under 18, so digitals and measurements are left out." : ""}`;
}
const tones = { yes: "good", maybe: "warn", no: "bad" } as const;

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const { org, role } = await pageMember(handle);
  const { pack, items, links, answers } = await found(packageDetail(org.id, id));
  const seen = new Map((await publicModels(org.id, items.map((item) => item.model_id))).map((model) => [model.id, model]));
  const canWrite = can(role, "write");
  const base = `/studio/${org.handle}/castings`;
  const now = Date.now();
  const linkNames = new Map(links.map((link) => [link.id, link.name]));
  const given = answers.filter((a) => a.answer || a.comment);
  return (
    <>
      <p className="mb-3"><Link href={`${base}/packages`} className="font-semibold underline underline-offset-4">All packages</Link></p>
      <PageHead title={pack.title} note={pack.client_name ? `For ${pack.client_name}` : undefined}>
        {canWrite && <><ButtonLink small look="quiet" href={`${base}/packages/${pack.id}/edit`}>Edit</ButtonLink><DeletePackage handle={org.handle} id={pack.id} title={pack.title} /></>}
      </PageHead>
      {pack.casting_id && <p className="mb-5">For the casting <Link href={`${base}/${pack.casting_id}`} className="font-semibold underline underline-offset-4">{pack.casting_title}</Link></p>}
      <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
        <Card title="Models and answers">
          <p className="text-soft">{given.length ? answerKinds.map((kind) => `${answerNames[kind]}: ${given.filter((a) => a.answer === kind).length}`).join(", ") : "No answers yet."}</p>
          {canWrite && pack.casting_id && given.some((a) => a.answer === "yes") && <ShortlistYeses handle={org.handle} id={pack.id} />}
          {pack.intro && <p className="mt-4 whitespace-pre-line wrap-anywhere">{pack.intro}</p>}
          <ol className="mt-4 divide-y divide-line">
            {items.map((item, i) => {
              const photo = seen.get(item.model_id)?.photos[0];
              return (
              <li key={item.model_id} className="flow-root py-4">
                <Face name={item.name} src={photo && photoSrc(org.handle, item.model_id, photo.id)} className="float-right ml-4 w-20 rounded-[10px] text-xl" />
                <b>{i + 1}. {item.name}</b>
                <p className="text-soft">{clientSees(seen.get(item.model_id))} <Link href={`/studio/${org.handle}/models/${item.model_id}`} className="underline underline-offset-4">Open<span className="sr-only"> {item.name}</span></Link></p>
                {item.note && <p className="whitespace-pre-line wrap-anywhere text-soft">{item.note}</p>}
                <ul className="mt-2 grid gap-2">
                  {given.filter((a) => a.model_id === item.model_id).map((a) => (
                    <li key={a.link_id} className="wrap-anywhere">{linkNames.get(a.link_id)}: {a.answer ? <Badge tone={tones[a.answer]}>{answerNames[a.answer]}</Badge> : "no answer"}{a.comment && <span className="block whitespace-pre-line">“{a.comment}”</span>}</li>
                  ))}
                </ul>
              </li>
              );
            })}
          </ol>
        </Card>
        <div className="grid gap-5">
        {pack.client_id && (
          <Card title="In their account">
            <p>{pack.shown_at ? `${pack.client_name} can see this when they sign in, and answer there.` : pack.accounts ? `${pack.client_name} can’t see this yet.` : `Nobody at ${pack.client_name} has an account yet. You can invite them from the client’s page, or use a private link below.`}</p>
            {canWrite && (pack.shown_at !== null || pack.accounts > 0) && <Press path={`${org.handle}/castings/packages/${pack.id}/show`} method="PUT" body={{ shown: pack.shown_at === null }}>{pack.shown_at ? "Stop showing it" : "Show it in their account"}</Press>}
          </Card>
        )}
        <PackageLinks handle={org.handle} id={pack.id} canWrite={canWrite} links={links.filter((link) => !link.account).map((link) => ({ id: link.id, name: link.name, opens: link.opens, state: linkState(link, now), ends: dayName(dayIn(org.timezone, link.expires_at), "en", "short") }))} />
        </div>
      </div>
    </>
  );
}
