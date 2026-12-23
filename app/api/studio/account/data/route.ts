import { requireUser } from "@/lib/platform/session";
import { myData } from "@/lib/platform/team/account";
import { route } from "@/lib/server/http";

export const GET = route(async (request) =>
  new Response(JSON.stringify(await myData(await requireUser(request)), null, 2), {
    headers: { "content-type": "application/json; charset=utf-8", "content-disposition": 'attachment; filename="my-data.json"', "cache-control": "no-store" },
  }));
