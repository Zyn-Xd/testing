/** A request we turn down, with a message that is safe to show. */
export class Refuse extends Error {
  // Written out, not as `constructor(readonly status …)`, so tests can load this file without building it.
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const reply = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { "cache-control": "no-store", ...headers } });

/** Wraps a route: refusals become clear answers, anything else a plain error. */
export function route<Args extends unknown[]>(handler: (request: Request, ...args: Args) => Promise<Response>) {
  return async (request: Request, ...args: Args) => {
    try {
      if (request.method !== "GET") sameSite(request);
      return await handler(request, ...args);
    } catch (error) {
      if (error instanceof Refuse) return reply({ error: error.message }, error.status);
      console.error(error);
      return reply({ error: "Something went wrong. Please try again." }, 500);
    }
  };
}

/** Changes are only accepted from the site itself. */
function sameSite(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host") ?? new URL(request.url).host;
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) throw new Refuse(403, "Open the site itself to do that.");
}

export async function readJson(request: Request, max = 20_000): Promise<Record<string, unknown>> {
  if (Number(request.headers.get("content-length")) > max * 4) throw new Refuse(413, "That is too long.");
  const text = await request.text();
  if (text.length > max) throw new Refuse(413, "That is too long.");
  try {
    const value: unknown = JSON.parse(text);
    if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  } catch {
    // Handled below, the same as any other unreadable request.
  }
  throw new Refuse(400, "The request could not be read.");
}
