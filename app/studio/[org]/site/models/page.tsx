import { SiteModels } from "@/components/studio/site/models";
import { listCore } from "@/lib/platform/core";
import { publicModels } from "@/lib/platform/models/public";
import { pageMember } from "@/lib/platform/session";
import { chosenModels } from "@/lib/platform/site/data";

export const metadata = { title: "Models on the website" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "manage");
  const [chosen, all] = await Promise.all([chosenModels(org.id), listCore("models", org.id)]);
  const ids = new Set(chosen.map((m) => m.id));
  const details = new Map((await publicModels(org.id, [...ids])).map((m) => [m.id, m]));
  const rows = chosen.map((m) => ({ ...m, minor: details.get(m.id)?.minor ?? false, photos: details.get(m.id)?.photos.filter((p) => p.book === "portfolio").length ?? 0 }));
  return (
    <>
      <p className="mb-6">A model is only shown if you choose them here. Changes show on the live website straight away. The photo is their cover, or their first portfolio photo if the cover is a digital. Digitals are never shown. Under-18s always show as a name only, going by the date of birth on their profile.</p>
      <SiteModels handle={org.handle} chosen={rows} others={all.filter((m) => m.status === "active" && !ids.has(m.id)).map(({ id, name, status }) => ({ id, name, status }))} />
    </>
  );
}
