import { oneOf } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import { agreeToHours, refuseHours } from "@/lib/platform/shoots/sent-hours";
import { readJson, reply, route } from "@/lib/server/http";

/** Agrees to hours a model sent, or turns them down with a reply. */
export const PUT = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  const input = await readJson(request, 3000);
  if (oneOf(input.answer, ["yes", "no"], "The answer") === "yes") await agreeToHours(member, id);
  else await refuseHours(member, id, input);
  return reply({ ok: true });
});
