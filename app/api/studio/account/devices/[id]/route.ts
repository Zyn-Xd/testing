import { requireUser } from "@/lib/platform/session";
import { signOutDevice } from "@/lib/platform/team/account";
import { reply, route } from "@/lib/server/http";

type Params = { params: Promise<{ id: string }> };

export const DELETE = route(async (request, { params }: Params) => {
  await signOutDevice((await requireUser(request)).id, (await params).id);
  return reply({ ok: true });
});
