import { showPackage } from "@/lib/platform/castings/packages";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

/** Send { shown: true } to put the package in the client's account, or false to take it back. */
export const PUT = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  await showPackage(member, id, (await readJson(request, 200)).shown === true);
  return reply({ ok: true });
});
