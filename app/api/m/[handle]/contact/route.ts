import type { Input } from "@/lib/platform/input";
import { saveMessage } from "@/lib/platform/site/messages";
import { loadLiveSite } from "@/lib/platform/site/public";
import { pagePath } from "@/lib/platform/site/rules";
import { limit } from "@/lib/server/auth";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ handle: string }> };
const HOUR = 3_600_000;

/** Takes a message from a site's contact form, as data or, without JavaScript, as a plain form. */
export const POST = route(async (request, { params }: Context) => {
  const site = await loadLiveSite((await params).handle);
  if (!site) throw new Refuse(404, "There is no such website.");
  const plain = request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded");
  const input: Input = plain ? await readForm(request) : await readJson(request, 8000);
  const page = site.doc.pages.find((p) => p.slug === input.page && p.sections.some((s) => s.type === "contact"));
  if (!page) throw new Refuse(404, "That form isn’t there any more.");
  const lang = input.lang === "fr" && site.doc.settings.french ? "fr" : "en";
  const back = (sent: 0 | 1) => new Response(null, { status: 303, headers: { location: `${pagePath(site.handle, page.slug, lang)}?sent=${sent}#contact` } });
  try {
    // A filled hidden box means a program. It is told all went well, so it doesn't try again.
    if (!input.website) {
      await limit(request, `site-contact:${site.orgId}`, { mine: 5, everyone: 200, window: HOUR });
      await saveMessage(site.orgId, input, lang);
    }
  } catch (error) {
    if (plain && error instanceof Refuse) return back(0);
    throw error;
  }
  return plain ? back(1) : reply({ ok: true }, 201);
});

async function readForm(request: Request): Promise<Input> {
  const text = await request.text();
  if (text.length > 40_000) throw new Refuse(413, "That is too long.");
  return Object.fromEntries(new URLSearchParams(text));
}
