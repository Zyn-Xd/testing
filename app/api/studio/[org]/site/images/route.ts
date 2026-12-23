import { text } from "@/lib/platform/input";
import { newId } from "@/lib/platform/secrets";
import { requireMember } from "@/lib/platform/session";
import { listImages } from "@/lib/platform/site/data";
import { imageInfo } from "@/lib/platform/site/image-info";
import { most } from "@/lib/platform/site/rules";
import { env } from "@/lib/server/env";
import { Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ org: string }> };
const max = { big: 1_200_000, small: 300_000 };
const MAX_SIDE = 4000;

export const GET = route(async (request, { params }: Context) => {
  const { org } = await requireMember(request, (await params).org, "manage");
  return reply({ images: await listImages(org.id) });
});

export const POST = route(async (request, { params }: Context) => {
  const { org } = await requireMember(request, (await params).org, "manage");
  if (!(Number(request.headers.get("content-length")) <= max.big + max.small + 10_000)) throw new Refuse(413, "That photo is too big.");
  const form = await request.formData().catch(() => {
    throw new Refuse(400, "The photo didn’t arrive.");
  });
  const alt = { en: text(form.get("alt_en"), "The description", 250), fr: text(form.get("alt_fr"), "The description in French", 250, false) };
  const read = async (size: "big" | "small") => {
    const file = form.get(size);
    if (!file || typeof file === "string") throw new Refuse(400, "The photo didn’t arrive.");
    if (file.size > max[size]) throw new Refuse(413, "That photo is too big.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    const info = imageInfo(bytes);
    if (!info) throw new Refuse(400, "That file isn’t a photo.");
    if (info.width > MAX_SIDE || info.height > MAX_SIDE) throw new Refuse(413, `A photo can be up to ${MAX_SIDE} pixels on each side.`);
    return { ...info, body: Buffer.from(bytes).toString("base64") };
  };
  const [big, small] = await Promise.all([read("big"), read("small")]);
  const id = newId();
  // The files only go in if the first line did, so the limit holds for two uploads at once.
  const file = "INSERT INTO site_image_files (image_id, size, body) SELECT id, ?, ? FROM site_images WHERE id = ?";
  const [saved] = await env.DB.batch([
    env.DB.prepare("INSERT INTO site_images (id, org_id, alt_en, alt_fr, type, width, height, small_width, small_type, created_at) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10 WHERE (SELECT count(*) FROM site_images WHERE org_id = ?2) < ?11 RETURNING id")
      .bind(id, org.id, alt.en, alt.fr, big.type, big.width, big.height, small.width, small.type, Date.now(), most.images),
    env.DB.prepare(file).bind("big", big.body, id),
    env.DB.prepare(file).bind("small", small.body, id),
  ]);
  if (!saved.results.length) throw new Refuse(409, `You can keep up to ${most.images} photos. Delete some you don’t use.`);
  return reply({ image: { id, alt_en: alt.en, alt_fr: alt.fr, width: big.width, height: big.height, small_width: small.width } }, 201);
});
