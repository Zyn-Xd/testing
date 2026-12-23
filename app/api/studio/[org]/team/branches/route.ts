import { addBranch, listBranches } from "@/lib/platform/branches";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

type Args = { params: Promise<{ org: string }> };

export const GET = route(async (request, { params }: Args) => {
  const { org } = await requireMember(request, (await params).org, "read");
  return reply({ branches: await listBranches(org.id) });
});
export const POST = route(async (request, { params }: Args) => {
  const member = await requireMember(request, (await params).org, "manage");
  return reply({ id: await addBranch(member, await readJson(request, 2000)) }, 201);
});
