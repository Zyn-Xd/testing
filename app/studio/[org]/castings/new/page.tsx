import { CastingForm } from "@/components/studio/castings/casting-form";
import { PageHead } from "@/components/studio/ui";
import { listCore } from "@/lib/platform/core";
import { pageMember } from "@/lib/platform/session";

export const metadata = { title: "New casting" };

export default async function Page({ params }: { params: Promise<{ org: string }> }) {
  const { org } = await pageMember((await params).org, "write");
  const clients = (await listCore("clients", org.id)).filter((c) => c.status === "active").map(({ id, name }) => ({ id, name }));
  return <><PageHead title="New casting" /><CastingForm handle={org.handle} clients={clients} /></>;
}
