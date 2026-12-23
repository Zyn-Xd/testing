import { signIn } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request) => {
  const { password } = await readJson(request, 2000);
  return reply({ ok: true }, 200, { "set-cookie": await signIn(request, password) });
});
