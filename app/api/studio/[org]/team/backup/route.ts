import { logged } from "@/lib/platform/orgs";
import { requireMember } from "@/lib/platform/session";
import { backup } from "@/lib/platform/team/backup";
import { limit } from "@/lib/server/auth";
import { route } from "@/lib/server/http";

export const GET = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "manage");
  const file = backup(member);
  await limit(request, `backup-${member.org.id}`, { mine: 10, everyone: 10, window: 3_600_000 });
  await logged(member, "downloaded everything in the workspace", "").run();
  return new Response(file, { headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="${member.org.handle}-${new Date().toISOString().slice(0, 10)}.json"`, "cache-control": "no-store" } });
});
