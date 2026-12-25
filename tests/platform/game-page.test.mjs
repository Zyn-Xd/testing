import assert from "node:assert/strict";
import { test } from "node:test";
import { visitor } from "./helper.mjs";

test("the game opens without an account, and the front page links to it", async () => {
  const call = visitor();
  const { status, data } = await call("GET", "/play");
  assert.equal(status, 200);
  for (const text of ["<title>Dress and walk: a catwalk game</title>", "Start today’s show", "All the shows", "Wet pavement"]) assert.ok(data.includes(text), text);
  assert.ok((await call("GET", "/")).data.includes('href="/play"'));
  assert.ok((await call("GET", "/sitemap.xml")).data.includes("/play</loc>"));
});
