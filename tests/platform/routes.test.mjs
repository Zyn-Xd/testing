// Rules every workspace address under /api/studio keeps, tried on all of them so a new one can't be forgotten.
import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { test } from "node:test";
import { visitor, workspace } from "./helper.mjs";

const root = fileURLToPath(new URL("../../app/api/studio/", import.meta.url));
const routes = globSync("[[]org[]]/**/route.ts", { cwd: root }).map((file) => {
  const code = readFileSync(join(root, file), "utf8");
  return { path: file.replaceAll("\\", "/").replace(/\/route\.ts$/, ""), methods: [...code.matchAll(/^export const (GET|POST|PUT|DELETE) =/gm)].map((found) => found[1]) };
});
const tries = routes.flatMap(({ path, methods }) => methods.map((method) => ({ method, path })));

/** Asks every address at once, but only a few at a time so the site isn't flooded. */
async function ask(call, handle) {
  const answers = [];
  const waiting = [...tries];
  await Promise.all(Array.from({ length: 6 }, async () => {
    for (let one = waiting.shift(); one; one = waiting.shift()) {
      const at = `/api/studio/${one.path.replace("[org]", handle).replace(/\[[^\]]+\]/g, "nothing")}`;
      const { status, data } = await call(one.method, at, one.method === "GET" ? undefined : {});
      answers.push({ name: `${one.method} ${one.path}`, status, data });
    }
  }));
  return answers;
}
const others = (answers, status) => answers.filter((answer) => answer.status !== status).map(({ name, status }) => `${name}: ${status}`);

test("every workspace address asks who you are, then whether you belong", async () => {
  assert.ok(tries.length > 130, `${tries.length} found`);
  const [me, stranger] = [await workspace(), await workspace()];
  assert.deepEqual(others(await ask(visitor(), me.handle), 401), [], "signed out");
  const outside = await ask(stranger.call, me.handle);
  assert.deepEqual(others(outside, 404), [], "someone from another workspace");
  // The same words as for a workspace that doesn't exist, so nobody can find out which ones do.
  assert.deepEqual(outside.filter(({ data }) => data.error !== "There is no such workspace.").map(({ name }) => name), []);
});
