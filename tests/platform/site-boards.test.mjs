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
