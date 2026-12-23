import { email, oneOf, text } from "@/lib/platform/input";
import { checkHandle, handleTaken, newOrg } from "@/lib/platform/orgs";
import { hashPassword, newId } from "@/lib/platform/secrets";
import { startSession } from "@/lib/platform/session";
import { limit } from "@/lib/server/auth";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

export const POST = route(async (request) => {
  const input = await readJson(request, 4000);
  const name = text(input.name, "Your name", 80);
  const address = email(input.email);
  const password = typeof input.password === "string" ? input.password : "";
  if (password.length < 12 || password.length > 200) throw new Refuse(400, "Use a password of 12 to 200 characters.");
  const org = { handle: checkHandle(input.handle), name: text(input.workspace, "The workspace name", 80), kind: oneOf(input.kind, ["solo", "agency"] as const, "The kind of workspace") };
  await limit(request, "join", { mine: 10, everyone: 500, window: 3_600_000 });
  if (await env.DB.prepare("SELECT 1 AS taken FROM users WHERE email = ?").bind(address).first()) throw new Refuse(409, "That email already has an account. Sign in instead.");
  if (await handleTaken(org.handle)) throw new Refuse(409, "That address is taken.");
  const id = newId();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO users (id, email, name, password, created_at) VALUES (?, ?, ?, ?, ?)").bind(id, address, name, await hashPassword(password), Date.now()),
    ...newOrg(id, org),
  ]);
  return reply({ handle: org.handle }, 201, { "set-cookie": await startSession(request, id) });
});
