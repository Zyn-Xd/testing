import { requireUser } from "@/lib/platform/session";
import { confirmPassword } from "@/lib/platform/team/password";
import { makeRecoveryCodes } from "@/lib/platform/team/safety";
import { readJson, reply, route } from "@/lib/server/http";

/** Makes new recovery codes and shows them once. */
export const POST = route(async (request) => {
  const user = await requireUser(request);
  await confirmPassword(request, user, (await readJson(request, 2000)).password);
  return reply({ codes: await makeRecoveryCodes(user.id) }, 201);
});
