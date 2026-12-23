import { openFile, removeFile } from "@/lib/platform/files/files";
import { requireMember } from "@/lib/platform/session";
import { reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; id: string }> };

/** Always a download, so nothing inside a file can run on this site. */
export const GET = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  const { name, type, bytes } = await openFile(await requireMember(request, org, "write"), id);
  return new Response(bytes, {
    headers: { "content-type": type, "content-length": String(bytes.length), "content-disposition": `attachment; filename="${name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`, "x-content-type-options": "nosniff", "cache-control": "no-store" },
  });
});
export const DELETE = route(async (request, { params }: Context) => {
  const { org, id } = await params;
  await removeFile(await requireMember(request, org, "write"), id);
  return reply({ ok: true });
});
