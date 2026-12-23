import { todayIn } from "@/lib/platform/bookings/days";
import { shownPosts } from "@/lib/platform/site/posts";
import { loadLiveSite } from "@/lib/platform/site/public";
import { pagePath } from "@/lib/platform/site/rules";
import { siteAddress } from "@/lib/server/address";

const safe = (text: string) => text.replace(/[<>&"']/g, (sign) => `&#${sign.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

/** The latest news for feed readers, in English. */
export async function GET(_request: Request, { params }: { params: Promise<{ handle: string }> }) {
  const site = await loadLiveSite((await params).handle);
  if (!site) return new Response("Not found", { status: 404 });
  const [address, { posts }] = await Promise.all([siteAddress(), shownPosts(site.orgId, todayIn(site.timezone), 1)]);
  const link = (slug: string) => safe(address + pagePath(site.handle, slug));
  const items = posts.map((post) => `<item><title>${safe(post.title.en)}</title><link>${link(`news/${post.slug}`)}</link><guid isPermaLink="false">${post.id}</guid><pubDate>${new Date(post.publishOn).toUTCString()}</pubDate>${post.summary.en && `<description>${safe(post.summary.en)}</description>`}</item>`);
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>${safe(site.doc.settings.name)}</title><link>${link("news")}</link><description>${safe(`News from ${site.doc.settings.name}`)}</description>\n${items.join("\n")}\n</channel></rss>\n`, {
    headers: { "content-type": "application/rss+xml; charset=utf-8", "cache-control": "public, max-age=900" },
  });
}
