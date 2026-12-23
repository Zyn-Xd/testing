import { requireUser } from "@/lib/platform/session";
import { changeEmail } from "@/lib/platform/team/account";
import { confirmPassword } from "@/lib/platform/team/password";
import { readJson, reply, route } from "@/lib/server/http";

export const PUT = route(async (request) => {
  const user = await requireUser(request);
  const input = await readJson(request, 1000);
  await confirmPassword(request, user, input.password);
  await changeEmail(user, input.email);
  return reply({ ok: true });
});
