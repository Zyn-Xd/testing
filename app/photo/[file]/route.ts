import { env } from "@/lib/server/env";

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const key = (await params).file.match(/^([\w-]+)\.webp$/)?.[1];
  const row = key && (await env.DB.prepare("SELECT type, body FROM photos WHERE key = ?").bind(key).first<{ type: string; body: string }>());
  if (!row) return new Response("Not found", { status: 404 });
  // The address changes with every new photo, so browsers can keep this one for good.
  return new Response(Buffer.from(row.body, "base64"), { headers: { "content-type": row.type, "cache-control": "public, max-age=31536000, immutable" } });
}
