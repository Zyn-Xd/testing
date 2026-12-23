import type { MetadataRoute } from "next";
import { siteAddress } from "@/lib/server/address";
import { liveHandles } from "@/lib/platform/site/public";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  // /admin isn't listed: it says noindex itself, and a crawler has to open it to read that.
  // Each published website has its own sitemap, and search engines only look for them here. If they can’t be read, the rules still go out.
  const [address, handles] = await Promise.all([siteAddress(), liveHandles().catch(() => [])]);
  return { rules: { userAgent: "*", disallow: "/api/" }, sitemap: ["/sitemap.xml", ...handles.map((handle) => `/m/${handle}/sitemap.xml`)].map((path) => address + path) };
}
