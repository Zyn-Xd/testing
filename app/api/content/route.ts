import { requireSignIn } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";
import { saveSettings } from "@/lib/server/settings";
import { checkContent } from "@/lib/server/validate";

export const PUT = route(async (request) => {
  await requireSignIn(request);
  const content = checkContent(await readJson(request, 120_000));
  await saveSettings({ content });
  return reply({ content });
});
