// Shared by the platform tests. Each run makes its own accounts, so test files can run side by side.
import { randomBytes, randomInt } from "node:crypto";

export const site = process.env.SITE ?? "http://localhost:5173";
if (!/^http:\/\/(localhost|127\.0\.0\.1):/.test(site)) throw new Error("This only runs on your own computer.");

/** A visitor with their own cookie and their own address, so one test's tries don't count against another's. */
export function visitor() {
  let cookie = "";
  const ip = `10.${randomInt(256)}.${randomInt(256)}.${randomInt(256)}`;
  return async function call(method, path, body, headers = {}) {
    const form = body instanceof FormData;
    const response = await fetch(site + path, { method, redirect: "manual", body: form ? body : body && JSON.stringify(body), headers: { origin: site, cookie, "cf-connecting-ip": ip, "x-real-ip": ip, ...headers } });
    const set = response.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    const text = await response.text();
    let data = text;
    try { data = JSON.parse(text); } catch { /* A page, not data. */ }
    return { status: response.status, headers: response.headers, data };
  };
}

/** Signs up a new account with its own workspace. `api("models")` gives /api/studio/<handle>/models. */
export async function workspace(kind = "agency") {
  const id = randomBytes(5).toString("hex");
  const account = { name: "Test Person", email: `t-${id}@example.com`, password: "a long test password", workspace: `Test ${id}`, handle: `t-${id}`, kind };
  const call = visitor();
  const made = await call("POST", "/api/studio/join", account);
  if (made.status !== 201) throw new Error(`Sign-up failed: ${JSON.stringify(made.data)}`);
  return { ...account, call, api: (path) => `/api/studio/${account.handle}/${path}`, page: (path = "") => `/studio/${account.handle}${path && `/${path}`}` };
}
