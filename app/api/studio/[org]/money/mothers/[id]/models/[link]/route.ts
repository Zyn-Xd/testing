import { endMotherModel } from "@/lib/platform/money/mothers";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

/** Sets the last day of an agreement. */
export const PUT = route(async (request, { params }: { params: Promise<{ org: string; id: string; link: string }> }) => {
  const { org, id, link } = await params;
  await endMotherModel(await requireMember(request, org, "money"), id, link, await readJson(request));
  return reply({ ok: true });
});
