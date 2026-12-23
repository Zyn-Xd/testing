import { apply } from "@/lib/platform/models/applications";
import { takeForm } from "@/lib/platform/site/form";
import { loadLiveSite } from "@/lib/platform/site/public";
import { pagePath } from "@/lib/platform/site/rules";
import { limit } from "@/lib/server/auth";
import { env } from "@/lib/server/env";
import { Refuse, route } from "@/lib/server/http";

const HOUR = 3_600_000;

export const POST = route(async (request, { params }: { params: Promise<{ handle: string }> }) => {
  const site = await loadLiveSite((await params).handle);
  const org = site && (await env.DB.prepare("SELECT id, timezone FROM orgs WHERE id = ?").bind(site.orgId).first<{ id: string; timezone: string }>());
  if (!site || !org) throw new Refuse(404, "There is no such website.");
  const langOf = (lang: unknown) => (lang === "fr" && site.doc.settings.french ? "fr" : "en");
  return takeForm(
    request,
    (input) => `${pagePath(site.handle, "apply", langOf(input.lang))}?sent={sent}${typeof input.role === "string" && /^[\w-]{1,40}$/.test(input.role) ? `&role=${input.role}` : ""}#apply`,
    async (input) => {
      await limit(request, `site-apply:${org.id}`, { mine: 5, everyone: 200, window: HOUR });
      await apply(org, input, langOf(input.lang));
    },
  );
});
