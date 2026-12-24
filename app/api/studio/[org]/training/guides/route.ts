import { oneOf } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import { insertGuide } from "@/lib/platform/training/content";
import { addGuide } from "@/lib/platform/training/guides";
import { starterGuide, starterKeys } from "@/lib/platform/training/starters";
import { readJson, reply, route } from "@/lib/server/http";

/** Starts an empty draft, or with { starter } one that's written already. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "write");
  const input = await readJson(request, 2000);
  const id = input.starter === undefined ? await addGuide(member, input) : await insertGuide(member, starterGuide(oneOf(input.starter, starterKeys, "The guide")), "added a starter guide");
  return reply({ id }, 201);
});
