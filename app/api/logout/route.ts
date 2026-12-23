import { requireSignIn, signOut } from "@/lib/server/auth";
import { reply, route } from "@/lib/server/http";

export const POST = route(async (request) => {
  await requireSignIn(request);
  return reply({ ok: true }, 200, { "set-cookie": await signOut(request) });
});
