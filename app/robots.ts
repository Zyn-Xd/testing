import type { MetadataRoute } from "next";
import { siteAddress } from "@/lib/server/address";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  // /admin isn't listed: it says noindex itself, and a crawler has to open it to read that.
  return { rules: { userAgent: "*", disallow: "/api/" }, sitemap: `${await siteAddress()}/sitemap.xml` };
}
