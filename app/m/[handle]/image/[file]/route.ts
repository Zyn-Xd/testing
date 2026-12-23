import { todayIn } from "@/lib/platform/bookings/days";
import { requireMember } from "@/lib/platform/session";
import { env } from "@/lib/server/env";
import { Refuse } from "@/lib/server/http";

type Context = { params: Promise<{ handle: string; file: string }> };
const missing = () => new Response("Not found", { status: 404 });

/** Visitors get only the photos the live version or news that is out uses. The workspace's managers get all of theirs, for the studio and previews. */
export async function GET(request: Request, { params }: Context) {
  const { handle, file } = await params;
  const [, id, small] = file.match(/^([0-9a-f-]{36})(-s)?$/) ?? [];
  if (!id) return missing();
  const row = await env.DB.prepare(
    `SELECT CASE f.size WHEN 'small' THEN i.small_type ELSE i.type END AS type, f.body,
      EXISTS (SELECT 1 FROM sites s JOIN site_versions v ON v.id = s.live_version WHERE s.org_id = o.id AND instr(v.doc, i.id)) AS live,
      o.timezone, (SELECT min(p.publish_on) FROM site_posts p JOIN sites s ON s.org_id = p.org_id AND s.live_version IS NOT NULL WHERE p.image = i.id AND p.state = 'live') AS news_on
      FROM orgs o JOIN site_images i ON i.org_id = o.id JOIN site_image_files f ON f.image_id = i.id AND f.size = ? WHERE o.handle = ? AND i.id = ?`,
  ).bind(small ? "small" : "big", handle, id).first<{ type: string; body: string; live: number; timezone: string; news_on: string | null }>();
  if (!row) return missing();
  const live = row.live === 1 || (row.news_on !== null && row.news_on <= todayIn(row.timezone));
  if (!live) {
    try {
      await requireMember(request, handle, "manage");
    } catch (error) {
      if (error instanceof Refuse) return missing();
      throw error;
    }
  }
  // A photo never changes, but it can be taken off the site, so public copies last a day.
  return new Response(Buffer.from(row.body, "base64"), { headers: { "content-type": row.type, "cache-control": live ? "public, max-age=86400" : "private, no-store" } });
}
