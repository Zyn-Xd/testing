import { CastingForm } from "@/components/studio/castings/casting-form";
import { PageHead } from "@/components/studio/ui";
import { castingDetail } from "@/lib/platform/castings/castings";
import { found } from "@/lib/platform/castings/pages";
import { listCore } from "@/lib/platform/core";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "Edit casting" };

export default async function Page({ params }: { params: Promise<{ org: string; id: string }> }) {
  const { org: handle, id } = await params;
  const { org } = await pageMember(handle, "write");
  const { casting, roles } = await found(castingDetail(org.id, id));
  const clients = (await listCore("clients", org.id)).filter((c) => c.status === "active" || c.id === casting.client_id).map(({ id, name }) => ({ id, name }));
  return <><PageHead title="Edit casting" note={casting.title} /><CastingForm handle={org.handle} clients={clients} casting={casting} roles={roles} /></>;
}
