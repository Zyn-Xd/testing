import { answerQuote } from "@/lib/platform/money/links";
import { limit } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ token: string }> }) => {
  await limit(request, "money-answer", { mine: 20, everyone: 3000, window: 3_600_000 });
  await answerQuote((await params).token, await readJson(request, 1000));
  return reply({ ok: true });
});
