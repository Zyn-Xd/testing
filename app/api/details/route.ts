import { requireSignIn } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";
import { saveSettings } from "@/lib/server/settings";
import { checkDetails } from "@/lib/server/validate";

export const PUT = route(async (request) => {
  await requireSignIn(request);
  const details = checkDetails(await readJson(request));
  await saveSettings(details);
  return reply(details);
});
