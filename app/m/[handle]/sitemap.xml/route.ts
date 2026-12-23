import { loadLiveSite } from "@/lib/platform/site/public";
import { pagePath } from "@/lib/platform/site/rules";
import { siteAddress } from "@/lib/server/address";

export async function GET(_request: Request, { params }: { params: Promise<{ handle: string }> }) {
  const site = await loadLiveSite((await params).handle);
  if (!site) return new Response("Not found", { status: 404 });
  const address = (await siteAddress()).replace(/[<>&"']/g, "");
  const { settings, pages } = site.doc;
  const languages = settings.french ? (["en", "fr"] as const) : (["en"] as const);
  const changed = new Date(site.publishedAt).toISOString();
  // Handles and page addresses are only letters, numbers and dashes, so nothing here needs escaping.
  const urls = pages.flatMap((page) => {
    const others = settings.french ? languages.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${address}${pagePath(site.handle, page.slug, l)}"/>`).join("") : "";
    return languages.map((l) => `<url><loc>${address}${pagePath(site.handle, page.slug, l)}</loc><lastmod>${changed}</lastmod>${others}</url>`);
  });
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>\n`, {
    headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
