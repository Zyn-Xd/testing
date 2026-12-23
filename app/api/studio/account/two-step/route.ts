import { requireUser } from "@/lib/platform/session";
import { appLink } from "@/lib/platform/team/codes";
import { confirmPassword } from "@/lib/platform/team/password";
import { getSafety, makeRecoveryCodes, startTwoStep, turnOffTwoStep, turnOnTwoStep } from "@/lib/platform/team/safety";
import { readJson, reply, route } from "@/lib/server/http";

/** Starts setting it up. */
export const POST = route(async (request) => {
  const user = await requireUser(request);
  await confirmPassword(request, user, (await readJson(request, 2000)).password);
  const secret = await startTwoStep(user.id);
  return reply({ secret, link: appLink(secret, user.email, "Agency Studio") }, 201);
});
/** Turns it on once a code from the app is right. Someone without recovery codes gets some, so losing a phone doesn't lose the account. */
export const PUT = route(async (request) => {
  const user = await requireUser(request);
  await turnOnTwoStep(request, user.id, (await readJson(request, 2000)).code);
  const { codesLeft } = await getSafety(user.id);
  return reply({ codes: codesLeft ? [] : await makeRecoveryCodes(user.id) });
});
export const DELETE = route(async (request) => {
  const user = await requireUser(request);
  await confirmPassword(request, user, (await readJson(request, 2000)).password);
  await turnOffTwoStep(user.id);
  return reply({ ok: true });
});
