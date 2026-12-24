import { requireMember } from "@/lib/platform/session";
import { setState } from "@/lib/platform/training/guides";
import { readJson, reply, route } from "@/lib/server/http";

/** Send { state }: draft, published or archived. */
export const PUT = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  await setState(await requireMember(request, org, "write"), id, await readJson(request, 200));
  return reply({ ok: true });
});
