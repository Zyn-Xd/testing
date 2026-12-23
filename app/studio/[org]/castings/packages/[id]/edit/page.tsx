import { PackageForm } from "@/components/studio/castings/package-form";
import { PageHead } from "@/components/studio/ui";
import { castingChoices } from "@/lib/platform/castings/castings";
import { packageDetail } from "@/lib/platform/castings/packages";
import { found } from "@/lib/platform/castings/pages";
import { listCore } from "@/lib/platform/core";
import { facesOf } from "@/lib/platform/models/faces";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Edit package" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const { org } = await pageMember(handle, "write");
  const [{ pack, items, answers }, models, clients, castings] = await Promise.all([found(packageDetail(org.id, id)), listCore("models", org.id), listCore("clients", org.id), castingChoices(org.id)]);
  const faces = await facesOf(org, models.map((m) => m.id));
  return (
    <>
      <PageHead title="Edit package" note="Changes show straight away on links you’ve already shared." />
      <PackageForm
        handle={org.handle}
        start={{ id: pack.id, title: pack.title, intro: pack.intro, client_id: pack.client_id, casting_id: pack.casting_id }}
        items={items}
        models={models.filter((m) => m.status === "active").map(({ id, name }) => ({ id, name }))}
        faces={faces}
        clients={clients.filter((c) => c.status === "active" || c.id === pack.client_id).map(({ id, name }) => ({ id, name }))}
        castings={pack.casting_id && !castings.some((c) => c.id === pack.casting_id) ? [{ id: pack.casting_id, name: pack.casting_title ?? "" }, ...castings] : castings}
        answered={answers.map((a) => a.model_id)}
      />
    </>
  );
}
