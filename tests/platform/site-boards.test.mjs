import assert from "node:assert/strict";
import { test } from "node:test";
import { visitor } from "./helper.mjs";
import { addModel, ok, publishedSite } from "./site-helper.mjs";

test("visitors filter models by board, and private tags never show", async () => {
  const me = await publishedSite();
  const [bea, cleo] = [await addModel(me, "Bea Test"), await addModel(me, "Cleo Test")];
  const put = async (model, body, status = 200) => ok(await me.call("PUT", me.api(`site/models/${model}`), body), status);
  await put(bea, { board: "Women" });
  await put(cleo, {});
  const guest = visitor();
  const look = async (query = "") => ok(await guest("GET", me.url(`/models${query}`)));
  assert.ok(!(await look()).includes("board="), "one board isn't a choice");
  await put(me.model, { board: " New faces " });
  const all = await look();
  assert.ok(all.includes("board=New%20faces") && all.includes("board=Women"));
  const women = await look("?board=Women");
  assert.ok(women.includes("Bea Test") && !women.includes("Ada Test") && !women.includes("Cleo Test"));
  assert.match(women, /rel="canonical" href="[^"?]*\/models"/, "search engines only keep the whole list");
  assert.ok((await look("?board=Gone")).includes("Cleo Test"));
  await put(bea, { shows: "photo" });
  assert.ok((await look()).includes("board=Women"), "changing what shows keeps the board");
  await put(bea, { board: "x".repeat(41) }, 400);
  assert.ok(ok(await me.call("GET", me.page("site/models"))).includes("New faces"));
});

test("a long list on the website can be searched by name", async () => {
  const me = await publishedSite();
  const guest = visitor();
  const look = async (query = "") => ok(await guest("GET", me.url(`/models${query}`)));
  assert.ok(!(await look()).includes('name="find"'), "a short list needs no search");
  const names = ["Zoë Lindt", "Bea Stone", "Bea Marsh", ...Array.from({ length: 9 }, (_, i) => `Extra ${i}`)];
  for (const name of names) ok(await me.call("PUT", me.api(`site/models/${await addModel(me, name)}`), name === "Bea Stone" ? { board: "Women" } : name === "Bea Marsh" ? { board: "Men" } : {}));
  await addModel(me, "Bea Private");
  assert.match(await look(), /name="find"/);
  const zoe = await look("?find=zoe");
  assert.ok(zoe.includes("Zoë Lindt") && !zoe.includes("Bea Stone"));
  const women = await look("?find=bea&board=Women");
  assert.ok(women.includes("Bea Stone") && !women.includes("Bea Marsh") && !women.includes("Bea Private"));
  assert.ok((await look("?find=stone%20BEA")).includes("Bea Stone"), "in any order");
  const none = await look(`?find=${encodeURIComponent('"><script>x')}`);
  assert.ok(none.includes("Nobody here has that name.") && !none.includes('"><script>x'));
});
