import { readJson, Refuse, reply } from "@/lib/server/http";
import type { Input } from "../input";

/**
 * Takes a form from an agency's website, as data or, without JavaScript, as a plain form that is sent back to its page.
 * `save` does the work, or refuses. A filled hidden box means a program: it is told all went well, so it doesn't try again.
 */
export async function takeForm(request: Request, page: (input: Input) => string, save: (input: Input) => Promise<void>) {
  const plain = request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded");
  const input: Input = plain ? await readForm(request) : await readJson(request, 8000);
  const where = page(input);
  const back = (sent: 0 | 1) => new Response(null, { status: 303, headers: { location: where.replace("{sent}", String(sent)) } });
  try {
    if (!input.website) await save(input);
  } catch (error) {
    if (plain && error instanceof Refuse) return back(0);
    throw error;
  }
  return plain ? back(1) : reply({ ok: true }, 201);
}

async function readForm(request: Request): Promise<Input> {
  const text = await request.text();
  if (text.length > 40_000) throw new Refuse(413, "That is too long.");
  return Object.fromEntries(new URLSearchParams(text));
}
