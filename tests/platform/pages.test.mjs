// Rules every page of the studio keeps, read from the files themselves.
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { workspace } from "./helper.mjs";

const root = new URL("../../app/", import.meta.url);
const files = (pattern) => globSync(pattern, { cwd: root }).map((name) => ({ name: name.replaceAll("\\", "/"), text: readFileSync(new URL(encodeURI(name.replaceAll("\\", "/")).replaceAll("[", "%5B").replaceAll("]", "%5D"), root), "utf8") }));

test("every studio page says what it is in the browser's tab", async () => {
  const pages = files("studio/[[]org[]]/**/page.tsx");
  assert.ok(pages.length > 70, `${pages.length} pages found`);
  assert.deepEqual(pages.filter(({ text }) => !/export const metadata[^=]*= \{ title: "[^"]+"/.test(text)).map(({ name }) => name), []);
  const me = await workspace();
  for (const [path, title] of [["", "Today"], ["bookings/board", "Bookings board"], ["money/invoices", "Invoices"], ["team/history", "History"]]) assert.match((await me.call("GET", me.page(path))).data, new RegExp(`<title>${title}</title>`), path);
});
