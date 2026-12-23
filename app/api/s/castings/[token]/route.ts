import { saveAnswer } from "@/lib/platform/castings/shared";
import { limit } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";

/** A client's answer. No account: the private link is what lets them in. */
export const PUT = route(async (request, { params }: { params: Promise<{ token: string }> }) => {
  const input = await readJson(request, 3000);
  await limit(request, "castings-answer", { mine: 300, everyone: 5000, window: 3_600_000 });
  await saveAnswer((await params).token, input);
  return reply({ ok: true });
});
