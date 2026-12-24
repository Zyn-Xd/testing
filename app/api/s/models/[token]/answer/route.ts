import { answerFromPage } from "@/lib/platform/models/answers";
import { needLink } from "@/lib/platform/models/own-page";
import { limit } from "@/lib/server/auth";
import { readJson, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ token: string }> }) => {
  await limit(request, "model-page", { mine: 60, everyone: 5000, window: 900_000 });
  await answerFromPage(await needLink((await params).token), await readJson(request, 2000));
  return reply({ ok: true });
});
