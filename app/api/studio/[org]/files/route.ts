import { abouts } from "@/lib/platform/about";
import { addFile } from "@/lib/platform/files/files";
import { MAX_FILE } from "@/lib/platform/files/types";
import { oneOf } from "@/lib/platform/input";
import { requireMember } from "@/lib/platform/session";
import { limit } from "@/lib/server/auth";
import { Refuse, reply, route } from "@/lib/server/http";

export const POST = route(async (request, { params }: { params: Promise<{ org: string }> }) => {
  const member = await requireMember(request, (await params).org, "write");
  if (Number(request.headers.get("content-length")) > MAX_FILE + 20_000) throw new Refuse(413, "That file is too big. The most is 4 MB.");
  await limit(request, `files:${member.org.id}`, { mine: 100, everyone: 300, window: 3_600_000 });
  const form = await request.formData().catch(() => {
    throw new Refuse(400, "The file didn’t arrive.");
  });
  return reply({ id: await addFile(member, oneOf(form.get("about"), abouts, "The record"), form.get("record"), form) }, 201);
});
