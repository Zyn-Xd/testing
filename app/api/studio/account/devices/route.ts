import { requireUser } from "@/lib/platform/session";
import { listDevices, sessionHash, signOutOtherDevices } from "@/lib/platform/team/account";
import { reply, route } from "@/lib/server/http";

export const GET = route(async (request) => {
  const user = await requireUser(request);
  const current = await sessionHash(request.headers);
  return reply({ devices: (await listDevices(user.id)).map((device) => ({ ...device, current: device.id === current })) });
});
/** Signs out every device except this one. */
export const DELETE = route(async (request) => {
  const user = await requireUser(request);
  await signOutOtherDevices(user.id, await sessionHash(request.headers));
  return reply({ ok: true });
});
