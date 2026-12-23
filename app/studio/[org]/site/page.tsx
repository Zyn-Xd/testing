import { AddPage, PageList, PublishPanel, StartSite } from "@/components/studio/site/overview";
import { pageMember } from "@/lib/platform/session";
import { chosenModels, findDraft, toDoc } from "@/lib/platform/site/data";
import { most, pagePath, problems } from "@/lib/platform/site/rules";
import { siteAddress } from "@/lib/server/address";

export const metadata = { title: "Website" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "manage");
  const [draft, models, address] = await Promise.all([findDraft(org.id), chosenModels(org.id), siteAddress()]);
  if (!draft) return <StartSite handle={org.handle} />;
  const { site, pages } = draft;
  return (
    <div className="grid gap-5">
      <PublishPanel handle={org.handle} address={address + pagePath(org.handle, "")} revision={site.revision} live={site.live_version !== null} changed={site.live_revision !== site.revision} problems={problems(toDoc(site.settings, pages), models.filter((m) => m.status === "active").length)} />
      <PageList handle={org.handle} pages={pages.map((p) => ({ id: p.id, name: p.name.en, path: pagePath(org.handle, p.slug), inMenu: p.inMenu }))} />
      {pages.length < most.pages && <AddPage handle={org.handle} />}
    </div>
  );
}
