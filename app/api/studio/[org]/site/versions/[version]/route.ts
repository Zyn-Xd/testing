import { oneOf } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import { copyToDraft, goLive } from "@/lib/platform/site/publish";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; version: string }> };

/** Goes back to a version: `{ to: "live" }` for visitors straight away, `{ to: "draft" }` to edit it first. */
export const POST = route(async (request, { params }: Context) => {
  const { org, version } = await params;
  const member = await requireMember(request, org, "manage");
  const to = oneOf((await readJson(request, 200)).to, ["live", "draft"] as const, "Where it goes");
  await (to === "live" ? goLive : copyToDraft)(member, version);
  return reply({ ok: true });
});
