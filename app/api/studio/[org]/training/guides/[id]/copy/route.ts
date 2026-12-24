import { requireMember } from "@/lib/platform/session";
import { copyGuide } from "@/lib/platform/training/guides";
import { reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  return reply({ id: await copyGuide(await requireMember(request, org, "write"), id) }, 201);
});
