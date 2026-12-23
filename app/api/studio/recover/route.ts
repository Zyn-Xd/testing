import { recover } from "@/lib/platform/team/safety";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request) => {
  await recover(request, await readJson(request, 2000));
  return reply({ ok: true });
});
