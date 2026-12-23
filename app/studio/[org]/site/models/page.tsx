import { SiteModels } from "@/components/studio/site/models";
import { listCore } from "@/lib/platform/core";
import { pageMember } from "@/lib/platform/session";
import { chosenModels } from "@/lib/platform/site/data";

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "manage");
  const [chosen, all] = await Promise.all([chosenModels(org.id), listCore("models", org.id)]);
  const ids = new Set(chosen.map((m) => m.id));
  return (
    <>
      <p className="mb-6">A model is only shown if you choose them here. Changes show on the live website straight away. Visitors see names only for now.</p>
      <SiteModels handle={org.handle} chosen={chosen} others={all.filter((m) => m.status === "active" && !ids.has(m.id)).map(({ id, name, status }) => ({ id, name, status }))} />
    </>
  );
}
