import { saveApproval } from "@/lib/platform/money/approval";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

/** Whether pay runs need a second person here. */
export const PUT = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  await saveApproval(await requireMember(request, (await params).org, "manage"), await readJson(request));
  return reply({ ok: true });
});
