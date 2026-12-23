import { Versions } from "@/components/studio/site/versions";
import { Empty } from "@/components/studio/ui";
import { pageMember } from "@/lib/platform/session";
import { findDraft } from "@/lib/platform/site/data";
import { listVersions } from "@/lib/platform/site/publish";
import { most } from "@/lib/platform/site/rules";
import { whenText } from "@/lib/platform/site/when";

export const metadata = { title: "Website versions" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "manage");
  const [draft, versions] = await Promise.all([findDraft(org.id), listVersions(org.id)]);
  if (!versions.length) return <Empty><p>No versions yet. Each time you publish, that version is kept here so you can go back to it.</p></Empty>;
  return (
    <>
      <p className="mb-6">The last {most.versions} versions are kept. Going back doesn’t bring back models or photos you have taken off since.</p>
      <Versions handle={org.handle} versions={versions.map((v) => ({ id: v.id, number: v.number, when: whenText(v.created_at, org.timezone), by: v.by ?? "Someone who has left", live: v.id === draft?.site.live_version }))} />
    </>
  );
}
