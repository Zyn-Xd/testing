import { bookChosen } from "@/lib/platform/castings/castings";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  return reply({ job_id: await bookChosen(await requireMember(request, org, "write"), id) }, 201);
});
