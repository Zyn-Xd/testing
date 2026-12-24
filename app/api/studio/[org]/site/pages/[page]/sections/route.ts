import { object } from "@/lib/platform/input";
import { newId } from "@/lib/platform/secrets";
import { requireMember } from "@/lib/platform/session";
import { section } from "@/lib/platform/site/check";
import { checkReferences, getPage, pageJson, touched } from "@/lib/platform/site/data";
import { most, sectionImages } from "@/lib/platform/site/rules";
import { env } from "@/lib/server/env";
import { readJson, Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string; page: string }> };

/** Adds a copy of a section to the end of this page. */
export const POST = route(async (request, { params }: Context) => {
  const { org: handle, page: id } = await params;
  const { org } = await requireMember(request, handle, "manage");
  const input = await readJson(request, 60_000);
  const page = await getPage(org.id, id);
  if (page.sections.length >= most.sections) throw new Refuse(409, `That page is full. A page can have up to ${most.sections} sections.`);
  const copy = { ...section(object(input.section)), id: newId() };
  const { sections } = await checkReferences(org.id, { sections: [copy] }, sectionImages(copy));
  const [saved] = await env.DB.batch<{ revision: number }>([
    env.DB.prepare("UPDATE site_pages SET data = ?, revision = revision + 1, updated_at = ? WHERE id = ? AND org_id = ? AND revision = ? RETURNING revision").bind(pageJson({ ...page, sections: [...page.sections, ...sections] }), Date.now(), id, org.id, page.revision),
    touched(org.id),
  ]);
  if (!saved.results.length) throw new Refuse(409, "Someone else has just changed that page. Try again.");
  return reply({ id: copy.id }, 201);
});
