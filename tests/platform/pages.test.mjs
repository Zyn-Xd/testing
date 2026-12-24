// Rules every page of the studio keeps, read from the files themselves.
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { visitor, workspace } from "./helper.mjs";

const root = new URL("../../app/", import.meta.url);
const files = (pattern) => globSync(pattern, { cwd: root }).map((name) => ({ name: name.replaceAll("\\", "/"), text: readFileSync(new URL(encodeURI(name.replaceAll("\\", "/")).replaceAll("[", "%5B").replaceAll("]", "%5D"), root), "utf8") }));

test("every studio page says what it is in the browser's tab", async () => {
  const pages = files("studio/[[]org[]]/**/page.tsx");
  assert.ok(pages.length > 70, `${pages.length} pages found`);
  assert.deepEqual(pages.filter(({ text }) => !/export const (metadata[^=]*= \{ title: "[^"]+"|generateMetadata = recordTitle\("\w+", "[^"]+"\))/.test(text)).map(({ name }) => name), []);
  const me = await workspace();
  for (const [path, title] of [["", "Today"], ["bookings/board", "Bookings board"], ["money/invoices", "Invoices"], ["team/history", "History"]]) assert.match((await me.call("GET", me.page(path))).data, new RegExp(`<title>${title}</title>`), path);
});

test("a private link that has ended answers with not found, whatever it was for", async () => {
  const kinds = files("s/*/[[]token[]]/page.tsx").map(({ name }) => name.split("/")[1]);
  assert.ok(kinds.length >= 7, kinds.join());
  for (const kind of kinds) {
    const answer = await visitor()("GET", `/s/${kind}/${"0".repeat(64)}`);
    assert.equal(answer.status, 404, kind);
    assert.match(answer.data, /Ask (whoever|the person who) sent it|This link|for a new one/, kind);
  }
});

test("the studio can be used from the keyboard without going through the menu each time", async () => {
  const me = await workspace();
  const html = (await me.call("GET", me.page("models"))).data;
  const [skip, menu, main] = [html.indexOf('href="#main"'), html.indexOf('aria-label="Studio"'), html.indexOf('<main id="main"')];
  assert.ok(skip > 0 && skip < menu && menu < main);
});

test("a tab names the record it shows, but only to people who can open it", async () => {
  const [me, other] = [await workspace(), await workspace()];
  const made = async (path, body) => (await me.call("POST", me.api(path), body)).data.id;
  const records = [
    ["models", await made("models", { name: "Ada <Secret>" }), "Ada &lt;Secret&gt;, model"],
    ["clients", await made("clients", { name: "Acme Secret", type: "brand" }), "Acme Secret, client"],
    ["bookings", await made("bookings", { title: "Secret shoot" }), "Secret shoot, booking"],
    ["castings", await made("castings", { title: "Secret casting", roles: [{ name: "Lead", wanted: 1, needs: "" }] }), "Secret casting, casting"],
  ];
  for (const [path, id, title] of records) {
    assert.ok(id, path);
    assert.ok((await me.call("GET", me.page(`${path}/${id}`))).data.includes(`<title>${title}</title>`), path);
    for (const [who, at] of [[visitor(), me.page(`${path}/${id}`)], [other.call, me.page(`${path}/${id}`)], [other.call, other.page(`${path}/${id}`)]]) {
      const { status, data } = await who("GET", at);
      assert.ok(status !== 200 && !/secret/i.test(data), `${path}: ${status}`);
    }
  }
});

test("every page the help answers point to exists", async () => {
  const me = await workspace();
  const help = (await me.call("GET", me.page("help"))).data;
  const links = [...new Set([...help.matchAll(/href="(\/studio\/[^"#?]+)"/g)].map((found) => found[1]))];
  assert.ok(links.length > 25 && links.includes(me.page("money/owed")) && links.includes(me.page("team/links")), `${links.length} links`);
  for (const link of links) assert.equal((await me.call("GET", link)).status, 200, link);
});
