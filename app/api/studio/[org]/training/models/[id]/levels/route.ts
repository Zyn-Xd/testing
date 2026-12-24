import { requireMember } from "@/lib/platform/session";
import { setLevel } from "@/lib/platform/training/plans";
import { readJson, reply, route } from "@/lib/server/http";

/** Notes how good they are at something from a day on. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  await setLevel(await requireMember(request, org, "write"), id, await readJson(request));
  return reply({ ok: true }, 201);
});
