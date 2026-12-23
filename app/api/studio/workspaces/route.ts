import { oneOf, text } from "@/lib/platform/input";
import { checkHandle, handleTaken, newOrg, orgsOf } from "@/lib/platform/orgs";
import { requireUser } from "@/lib/platform/session";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

const MOST = 10;

export const GET = route(async (request) => reply({ workspaces: await orgsOf((await requireUser(request)).id) }));

export const POST = route(async (request) => {
  const user = await requireUser(request);
  const input = await readJson(request, 2000);
  const org = { handle: checkHandle(input.handle), name: text(input.name, "The workspace name", 80), kind: oneOf(input.kind, ["solo", "agency"] as const, "The kind of workspace") };
  if ((await orgsOf(user.id)).filter((o) => o.role === "owner").length >= MOST) throw new Refuse(409, `You can own up to ${MOST} workspaces.`);
  if (await handleTaken(org.handle)) throw new Refuse(409, "That address is taken.");
  await env.DB.batch(newOrg(user.id, org));
  return reply({ handle: org.handle }, 201);
});
