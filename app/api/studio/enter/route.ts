import { orgsOf } from "@/lib/platform/orgs";
import { checkPassword } from "@/lib/platform/secrets";
import { startSession } from "@/lib/platform/session";
import { limit } from "@/lib/server/auth";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

export const POST = route(async (request) => {
  const input = await readJson(request, 2000);
  await limit(request, "enter", { mine: 10, everyone: 1000, window: 900_000 });
  const user = await env.DB.prepare("SELECT id, password FROM users WHERE email = ?").bind(String(input.email ?? "").trim().toLowerCase()).first<{ id: string; password: string }>();
  if (!(await checkPassword(String(input.password ?? "").slice(0, 200), user?.password)) || !user) throw new Refuse(401, "That email and password don’t match.");
  const [first] = await orgsOf(user.id);
  return reply({ handle: first?.handle ?? null }, 200, { "set-cookie": await startSession(user.id) });
});
