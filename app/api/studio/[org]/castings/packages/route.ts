import { createPackage } from "@/lib/platform/castings/packages";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "write");
  return reply({ id: await createPackage(member, await readJson(request, 60_000)) }, 201);
});
