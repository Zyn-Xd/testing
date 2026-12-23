import { addStarters } from "@/lib/platform/messages/templates";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

/** Copies the example templates into a workspace. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  await addStarters(await requireMember(request, (await params).org, "write"));
  return reply({ ok: true }, 201);
});
