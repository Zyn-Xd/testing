import { headers } from "next/headers";

/** The address this visit came in on, so it is right on any domain. */
export async function siteAddress() {
  const host = (await headers()).get("host") ?? "localhost";
  return `${/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? "http" : "https"}://${host}`;
}
