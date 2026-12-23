import { requireSignIn } from "@/lib/server/auth";
import { reply, route } from "@/lib/server/http";
import { loadAdmin } from "@/lib/server/site";

export const GET = route(async (request) => {
  await requireSignIn(request);
  return reply(await loadAdmin());
});
