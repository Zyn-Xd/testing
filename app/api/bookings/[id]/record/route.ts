import { requireSignIn } from "@/lib/server/auth";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";
import { checkRecord } from "@/lib/server/validate";

type Context = { params: Promise<{ id: string }> };

export const PUT = route(async (request, { params }: Context) => {
  await requireSignIn(request);
  const record = checkRecord(await readJson(request));
  // Written only while the request still exists, so a deleted one can't leave notes behind.
  const saved = await env.DB.prepare("INSERT OR REPLACE INTO job_records (booking, data) SELECT id, ? FROM bookings WHERE id = ? RETURNING booking")
    .bind(JSON.stringify(record), Number((await params).id))
    .first();
  if (!saved) throw new Refuse(404, "That request is gone.");
  return reply({ record });
});
