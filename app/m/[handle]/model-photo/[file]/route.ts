import { getPhotoFile } from "@/lib/platform/models/photos";
import { requireMember } from "@/lib/platform/session";
import { photoOnSite } from "@/lib/platform/site/public";
import { Refuse } from "@/lib/server/http";

type Context = { params: Promise<{ handle: string; file: string }> };
const missing = () => new Response("Not found", { status: 404 });

/** The one photo a site shows of a model. Before the site is published, only its managers get it. */
export async function GET(request: Request, { params }: Context) {
  const { handle, file } = await params;
  const [, id, small] = file.match(/^([0-9a-f-]{36})(-s)?$/) ?? [];
  const found = id ? await photoOnSite(handle, id) : null;
  if (!found) return missing();
  if (!found.live) {
    try {
      await requireMember(request, handle, "manage");
    } catch (error) {
      if (error instanceof Refuse) return missing();
      throw error;
    }
  }
  const photo = await getPhotoFile(found.orgId, found.modelId, id, small ? "small" : "big");
  // A model can be taken off the site at any time, so public copies last only a few minutes.
  return photo ? new Response(Buffer.from(photo.body, "base64"), { headers: { "content-type": photo.type, "cache-control": found.live ? "public, max-age=300" : "private, no-store" } }) : missing();
}
