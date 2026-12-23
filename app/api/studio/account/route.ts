import { endSession, requireUser } from "@/lib/platform/session";
import { changeName, deleteAccount } from "@/lib/platform/team/account";
import { confirmPassword } from "@/lib/platform/team/password";
import { readJson, reply, route } from "@/lib/server/http";

export const PUT = route(async (request) => {
  const user = await requireUser(request);
  await changeName(user, (await readJson(request, 1000)).name);
  return reply({ ok: true });
});

export const DELETE = route(async (request) => {
  const user = await requireUser(request);
  const input = await readJson(request, 10_000);
  await confirmPassword(request, user, input.password);
  await deleteAccount(user, input.workspaces);
  return reply({ ok: true }, 200, { "set-cookie": await endSession(request) });
});
