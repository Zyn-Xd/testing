import { mergeClients } from "@/lib/platform/clients/merge";
import { needClient } from "@/lib/platform/clients/queries";
import { requireMember } from "@/lib/platform/session";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; client: string }> };

/** Merges the client named in `from` into the one in the address. */
export const POST = route(async (request, { params }: Context) => {
  const { org, client } = await params;
  const member = await requireMember(request, org, "write");
  const keep = await needClient(member.org.id, client);
  const from = await needClient(member.org.id, (await readJson(request)).from);
  if (keep.id === from.id) throw new Refuse(400, "Pick two different clients.");
  await mergeClients(member, keep, from);
  return reply({ ok: true });
});
