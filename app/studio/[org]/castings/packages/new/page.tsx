import { PackageForm } from "@/components/studio/castings/package-form";
import { PageHead } from "@/components/studio/ui";
import { castingChoices, castingDetail } from "@/lib/platform/castings/castings";
import { found } from "@/lib/platform/castings/pages";
import { listCore } from "@/lib/platform/core";
import { facesOf } from "@/lib/platform/models/faces";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "New package" };

type Props = { params: Promise<{ org: string }>; searchParams: Promise<{ casting?: string | string[] }> };

/** Coming from a casting, the package starts with everyone still in the running for it. */
export default async function Page({ params, searchParams }: Props) {
  const { org } = await pageMember((await params).org, "write");
  const { casting: from } = await searchParams;
  const [detail, models, clients, castings] = await Promise.all([
    typeof from === "string" ? found(castingDetail(org.id, from)) : null,
    listCore("models", org.id),
    listCore("clients", org.id),
    castingChoices(org.id),
  ]);
  const people = new Map(detail?.people.filter((p) => p.stage !== "passed").map((p) => [p.model_id, { model_id: p.model_id, name: p.name, note: "" }]));
  const faces = await facesOf(org, models.map((m) => m.id));
  const casting = detail?.casting;
  return (
    <>
      <PageHead title="New package" />
      <PackageForm
        handle={org.handle}
        start={{ title: casting?.title ?? "", intro: "", client_id: casting?.client_id ?? null, casting_id: casting?.id ?? null }}
        items={[...people.values()]}
        models={models.filter((m) => m.status === "active").map(({ id, name }) => ({ id, name }))}
        faces={faces}
        clients={clients.filter((c) => c.status === "active" || c.id === casting?.client_id).map(({ id, name }) => ({ id, name }))}
        castings={casting && !castings.some((c) => c.id === casting.id) ? [{ id: casting.id, name: casting.title }, ...castings] : castings}
      />
    </>
  );
}
