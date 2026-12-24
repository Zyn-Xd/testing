import { requireMember } from "@/lib/platform/session";
import { keepPreview } from "@/lib/platform/site/previews";
import { readJson, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string }> };

/** Keeps unsaved changes for the preview beside the editor: `{ page }` or `{ settings }`. */
export const PUT = route(async (request, { params }: Context) => {
  const member = await requireMember(request, (await params).org, "manage");
  await keepPreview(member, await readJson(request, 100_000));
  return reply({ ok: true });
});
