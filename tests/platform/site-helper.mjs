// Steps the website tests share.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { workspace } from "./helper.mjs";

const file = (name) => readFile(new URL(`../../public/img/${name}`, import.meta.url));
export const both = (en = "", fr = "") => ({ en, fr });
export const ok = (answer, status = 200) => {
  assert.equal(answer.status, status, JSON.stringify(answer.data).slice(0, 300));
  return answer.data;
};

/** A workspace with a started website. Its pages are found by kind. */
export async function startedSite(kind) {
  const me = await workspace(kind);
  ok(await me.call("POST", me.api("site"), {}), 201);
  const html = ok(await me.call("GET", me.page("site")));
  const ids = [...new Set([...html.matchAll(/site\/pages\/([0-9a-f-]{36})/g)].map((m) => m[1]))];
  const pages = {};
  for (const id of ids) {
    const { page } = ok(await me.call("GET", me.api(`site/pages/${id}`)));
    pages[page.kind] = page;
  }
  return { ...me, pages, url: (path = "") => `/m/${me.handle}${path}` };
}
export async function savePage(me, page, change) {
  const next = { ...page, ...change };
  const { revision } = ok(await me.call("PUT", me.api(`site/pages/${page.id}`), next));
  return { ...next, revision };
}
export async function photo({ big = "hero.webp", alt = "A person in a red top", bytes, type = "image/webp" } = {}) {
  const form = new FormData();
  form.set("big", new Blob([bytes ?? (await file(big))], { type }), "a");
  form.set("small", new Blob([await file("hero-s.webp")]), "b");
  form.set("alt_en", alt);
  return form;
}
export async function addModel(me, name) {
  return ok(await me.call("POST", me.api("models"), { name }), 201).id;
}
/** The draft's revision, as the Publish button would send it. */
export async function revision(me) {
  const html = ok(await me.call("GET", me.page("site")));
  return Number(html.match(/\\?"revision\\?":(\d+)/)?.[1]);
}
export const publish = async (me) => me.call("POST", me.api("site/publish"), { revision: await revision(me) });

/** Fills in what the first draft leaves empty, then publishes. */
export async function publishedSite(kind) {
  const me = await startedSite(kind);
  const model = await addModel(me, "Ada Test");
  ok(await me.call("PUT", me.api(`site/models/${model}`), {}));
  const [words] = me.pages.about.sections;
  me.pages.about = await savePage(me, me.pages.about, { sections: [{ ...words, body: both("First part.\n\nSecond part.") }] });
  ok(await publish(me));
  return { ...me, model };
}
