import assert from "node:assert/strict";
import { test } from "node:test";
import { workspace } from "./helper.mjs";
import { ok } from "./site-helper.mjs";

const kinds = { agency: ["home", "about", "roster", "contact"], roster: ["home", "contact"], story: ["home", "about", "custom", "roster", "contact"], single: ["home"] };

test("each layout starts a draft whose pages all open", async () => {
  await Promise.all(Object.entries(kinds).map(async ([layout, expected]) => {
    const me = await workspace();
    ok(await me.call("POST", me.api("site"), { layout }), 201);
    const ids = [...new Set([...ok(await me.call("GET", me.page("site"))).matchAll(/site\/pages\/([0-9a-f-]{36})/g)].map((m) => m[1]))];
    const pages = await Promise.all(ids.map(async (id) => ok(await me.call("GET", me.api(`site/pages/${id}`))).page));
    assert.deepEqual(pages.map((page) => page.kind).sort(), [...expected].sort(), layout);
    for (const page of pages) {
      const html = ok(await me.call("GET", `/m/${me.handle}${page.slug && `/${page.slug}`}?draft=1`));
      // A list of models has no heading until somebody is on it.
      const headed = page.sections[0].type !== "models";
      assert.equal(html.match(/<h1/g)?.length ?? 0, headed ? 1 : 0, `${layout} ${page.slug}`);
      for (const section of page.sections) if (section.type === "action") assert.ok(pages.some((p) => `page:${p.id}` === section.button.to), "the button goes to a page that exists");
    }
  }));
  const me = await workspace();
  assert.equal((await me.call("POST", me.api("site"), { layout: "copy" })).status, 400);
});
