import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClientForm } from "@/components/studio/clients/client-form";
import { PageHead } from "@/components/studio/ui";
import { editable, findClient, tagsInUse, tagsOf } from "@/lib/platform/clients/queries";
import { markOf } from "@/lib/platform/seen";
import { pageMember } from "@/lib/platform/session";

export const metadata: Metadata = { title: "Change a client" };

export default async function Page({ params }: { params: Promise<{ org: string; client: string }> }) {
  const { org: handle, client: id } = await params;
  const { org } = await pageMember(handle, "write");
  const client = await findClient(org.id, id);
  if (!client || client.into_id) notFound();
  const [tags, used] = await Promise.all([tagsOf(org.id, id), tagsInUse(org.id)]);
  return <><PageHead title={`Change ${client.name}`} /><ClientForm org={org.handle} client={client} seen={await markOf(editable(client, tags))} tags={tags} tagsInUse={used} /></>;
}
