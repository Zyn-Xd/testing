import { takeForm } from "@/lib/platform/site/form";
import { saveMessage } from "@/lib/platform/site/messages";
import { loadLiveSite } from "@/lib/platform/site/public";
import { pagePath } from "@/lib/platform/site/rules";
import { limit } from "@/lib/server/auth";
import { Refuse, route } from "@/lib/server/http";

const HOUR = 3_600_000;

export const POST = route(async (request, { params }: { params: Promise<{ handle: string }> }) => {
  const site = await loadLiveSite((await params).handle);
  if (!site) throw new Refuse(404, "There is no such website.");
  const langOf = (lang: unknown) => (lang === "fr" && site.doc.settings.french ? "fr" : "en");
  return takeForm(
    request,
    (input) => {
      const page = site.doc.pages.find((p) => p.slug === input.page && p.sections.some((s) => s.type === "contact"));
      if (!page) throw new Refuse(404, "That form isn’t there any more.");
      return `${pagePath(site.handle, page.slug, langOf(input.lang))}?sent={sent}#contact`;
    },
    async (input) => {
      await limit(request, `site-contact:${site.orgId}`, { mine: 5, everyone: 200, window: HOUR });
      await saveMessage(site.orgId, input, langOf(input.lang));
    },
  );
});
