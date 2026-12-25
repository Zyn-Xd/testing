import type { MetadataRoute } from "next";
import { shootSlugs } from "@/lib/format";
import { siteAddress } from "@/lib/server/address";
import { loadSiteSafely } from "@/lib/server/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [address, { content }] = await Promise.all([siteAddress(), loadSiteSafely()]);
  return [{ url: `${address}/` }, { url: `${address}/demo` }, { url: `${address}/play` }, ...shootSlugs(content.jobs).map((slug) => ({ url: `${address}/shoots/${slug}` }))];
}
