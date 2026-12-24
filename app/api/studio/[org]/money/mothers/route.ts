import { addMother } from "@/lib/platform/money/mothers";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "money");
  return reply({ id: await addMother(member, await readJson(request)) }, 201);
});
