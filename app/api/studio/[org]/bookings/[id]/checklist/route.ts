import { MOST, readItem } from "@/lib/platform/bookings/input";
import { getCore } from "@/lib/platform/core";
import { requireMember } from "@/lib/platform/session";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

/** Checklist items are saved one by one, so two people packing at once don't undo each other. They are too small for the history. */
export const POST = route(async (request, { params }: { params: Promise<{ org: string; id: string }> }) => {
  const { org, id } = await params;
  const member = await requireMember(request, org, "write");
  const item = readItem(await readJson(request, 2000));
  const job = await getCore("jobs", member.org.id, id);
  const [added] = await env.DB.batch([
    env.DB.prepare(`INSERT INTO booking_items (id, org_id, job_id, kind, label, created_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6 WHERE (SELECT count(*) FROM booking_items WHERE job_id = ?3) < ${MOST.items} RETURNING id`)
      .bind(item.id, member.org.id, job.id, item.kind, item.label, Date.now()),
  ]);
  if (!added.results.length) throw new Refuse(409, `A checklist can have up to ${MOST.items} items.`);
  return reply({ id: item.id }, 201);
});
