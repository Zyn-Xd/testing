import { env } from "@/lib/server/env";
import { reply } from "@/lib/server/http";

/** For a service that watches whether the site is up. It says only yes or no, because anyone can ask. */
export async function GET() {
  try {
    await env.DB.prepare("SELECT 1 FROM orgs LIMIT 1").all();
    return reply({ ok: true });
  } catch (error) {
    console.error(error);
    return reply({ ok: false }, 503);
  }
}
