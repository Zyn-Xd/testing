import { moveToBranch } from "@/lib/platform/branches";
import { oneOf, text } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import { readJson, reply, route } from "@/lib/server/http";

/** Puts one model or booking in a branch. An empty `branch` takes it out. */
export const PUT = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "write");
  const input = await readJson(request, 1000);
  await moveToBranch(member, oneOf(input.kind, ["models", "jobs"] as const, "The kind"), text(input.id, "The record", 100), input.branch);
  return reply({ ok: true });
});
