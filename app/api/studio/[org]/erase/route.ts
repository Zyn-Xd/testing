import { eraseClient, eraseModel } from "@/lib/platform/erase";
import { oneOf, text } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import { confirmPassword } from "@/lib/platform/team/password";
import { readJson, reply, route } from "@/lib/server/http";

/** Erases one archived model or client for good. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "manage");
  const input = await readJson(request, 1000);
  const kind = oneOf(input.kind, ["models", "clients"] as const, "The kind");
  const id = text(input.id, "The record", 100);
  await confirmPassword(request, member.user, input.password);
  await (kind === "models" ? eraseModel : eraseClient)(member, id);
  return reply({ ok: true });
});
