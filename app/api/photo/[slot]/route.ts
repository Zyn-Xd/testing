import { slotKeys } from "@/lib/photos";
import { requireSignIn } from "@/lib/server/auth";
import { env } from "@/lib/server/env";
import { Refuse, reply, route } from "@/lib/server/http";

type Context = { params: Promise<{ slot: string }> };
const MAX_PHOTO = 1_200_000;

/** Reads the first bytes, because a file's name and stated type can't be trusted. */
function photoType(bytes: Uint8Array) {
  const text = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "image/webp";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  throw new Refuse(400, "That file isn’t a photo.");
}

export const PUT = route(async (request, { params }: Context) => {
  await requireSignIn(request);
  const { slot } = await params;
  if (!slotKeys.includes(slot)) throw new Refuse(404, "There is no such photo.");
  if (Number(request.headers.get("content-length")) > 2 * MAX_PHOTO + 10_000) throw new Refuse(413, "That photo is too big.");
  const form = await request.formData();
  const version = Date.now();
  const save = async (field: string, key: string) => {
    const file = form.get(field);
    if (!file || typeof file === "string") throw new Refuse(400, "The photo didn’t arrive.");
    if (file.size > MAX_PHOTO) throw new Refuse(413, "That photo is too big.");
    const bytes = new Uint8Array(await file.arrayBuffer());
    return env.DB.prepare("INSERT OR REPLACE INTO photos (key, v, type, body) VALUES (?, ?, ?, ?)").bind(key, version, photoType(bytes), Buffer.from(bytes).toString("base64"));
  };
  await env.DB.batch(await Promise.all([save("big", slot), save("small", `${slot}-s`)]));
  return reply({ version });
});

export const DELETE = route(async (request, { params }: Context) => {
  await requireSignIn(request);
  const { slot } = await params;
  await env.DB.prepare("DELETE FROM photos WHERE key IN (?, ?)").bind(slot, `${slot}-s`).run();
  return reply({ ok: true });
});
