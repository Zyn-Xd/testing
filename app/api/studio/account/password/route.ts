import { requireUser } from "@/lib/platform/session";
import { changePassword, sessionHash } from "@/lib/platform/team/account";
import { confirmPassword } from "@/lib/platform/team/password";
import { readJson, reply, route } from "@/lib/server/http";

/** Every other device is signed out, in case the old password was known to someone. */
export const PUT = route(async (request) => {
  const user = await requireUser(request);
  const input = await readJson(request, 2000);
  const saved = await confirmPassword(request, user, input.password);
  await changePassword(user, input.next, saved, await sessionHash(request.headers));
  return reply({ ok: true });
});
