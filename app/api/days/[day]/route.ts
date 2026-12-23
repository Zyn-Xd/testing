import { isDay } from "@/lib/format";
import { requireSignIn } from "@/lib/server/auth";
import { env } from "@/lib/server/env";
import { Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ day: string }> };

const change = (sql: string) =>
  route(async (request, { params }: Context) => {
    await requireSignIn(request);
    const { day } = await params;
    if (!isDay(day)) throw new Refuse(400, "That isn’t a date.");
    await env.DB.prepare(sql).bind(day).run();
    return reply({ ok: true });
  });

export const PUT = change("INSERT OR IGNORE INTO days (day) VALUES (?)");
export const DELETE = change("DELETE FROM days WHERE day = ?");
