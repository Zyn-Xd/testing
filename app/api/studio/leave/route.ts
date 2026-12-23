import { endSession } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

export const POST = route(async (request) => reply({ ok: true }, 200, { "set-cookie": await endSession(request) }));
