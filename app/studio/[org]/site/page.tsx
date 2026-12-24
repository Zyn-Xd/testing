import { AddPage, PageList, PublishPanel, StartSite } from "@/components/studio/site/overview";
import { pageMember } from "@/lib/platform/session";
import { applySettings } from "@/lib/platform/models/applications";
import { chosenModels, findDraft, listImages, toDoc } from "@/lib/platform/site/data";
import { advice, most, pagePath, problems } from "@/lib/platform/site/rules";
import { siteAddress } from "@/lib/server/address";

export const metadata = { title: "Website" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "manage");
  const [draft, models, address, images, { open }] = await Promise.all([findDraft(org.id), chosenModels(org.id), siteAddress(), listImages(org.id), applySettings(org.id)]);
  if (!draft) return <StartSite handle={org.handle} />;
  const { site, pages } = draft;
  const doc = toDoc(site.settings, pages);
  const active = models.filter((m) => m.status === "active");
  return (
    <div className="grid gap-5">
      <PublishPanel handle={org.handle} address={address + pagePath(org.handle, "")} revision={site.revision} live={site.live_version !== null} changed={site.live_revision !== site.revision} problems={problems(doc, active.length, { applying: open, boards: active.map((m) => m.board) })} advice={advice(doc, images)} />
      <PageList handle={org.handle} pages={pages.map((p) => ({ id: p.id, name: p.name.en, path: pagePath(org.handle, p.slug), inMenu: p.inMenu, noindex: p.noindex === true }))} />
      {pages.length < most.pages && <AddPage handle={org.handle} />}
    </div>
  );
}
