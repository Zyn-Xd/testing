import assert from "node:assert/strict";
import { test } from "node:test";
import { letterIcon } from "../../lib/platform/site/icon.ts";
import { visitor, workspace } from "./helper.mjs";

test("private pages can't be framed, kept or indexed, and load nothing from elsewhere", async () => {
  const me = await workspace();
  for (const path of ["/studio", me.page(), me.page("bookings/calendar"), "/account", "/enter", "/join", "/recover", "/s/bookings/none", "/admin"]) {
    const { headers } = await me.call("GET", path);
    assert.equal(headers.get("x-frame-options"), "DENY", path);
    assert.match(headers.get("cache-control"), /no-store/, path);
    assert.match(headers.get("x-robots-tag"), /noindex/, path);
    assert.match(headers.get("content-security-policy"), /default-src 'none'.*frame-ancestors 'none'/, path);
  }
  const front = await visitor()("GET", "/");
  assert.equal(front.headers.get("x-robots-tag"), null, "the front page can be found");
  assert.equal(front.headers.get("x-content-type-options"), "nosniff");
});

test("the icon, the manifest and the missing page", async () => {
  const guest = visitor();
  assert.match((await guest("GET", "/icon.svg")).headers.get("content-type"), /svg/);
  assert.equal((await guest("GET", "/manifest.webmanifest")).data.start_url, "/studio");
  const missing = await guest("GET", "/nothing-here");
  assert.equal(missing.status, 404);
  assert.match(missing.data, /This page isn’t here/);
});

test("a site's own tab icon is its first letter, never code", () => {
  assert.match(decodeURIComponent(letterIcon("  étoile")), />É</);
  assert.match(decodeURIComponent(letterIcon("<script>")), />S</);
  assert.match(decodeURIComponent(letterIcon("!!")), />•</);
});

test("anyone can ask whether the site and its database are up, and learns nothing else", async () => {
  const { status, headers, data } = await visitor()("GET", "/api/health");
  assert.equal(status, 200);
  assert.deepEqual(data, { ok: true });
  assert.match(headers.get("cache-control"), /no-store/);
});
