import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { keepListShort } from "../../scripts/dev-registry.ts";

const file = readFileSync(new URL("../../node_modules/vinext/dist/shims/internal/als-registry.js", import.meta.url), "utf8");
/** Reloads code thousands of times, as days of editing do, and then opens a page. */
const afterDays = async (code) => {
  // Each copy gets its own list, so one test can't affect the other.
  const own = `const OWN = "${Math.random()}";\n${code.replaceAll("Symbol.for(", "Symbol.for(OWN + ")}`;
  const made = await import(`data:text/javascript,${encodeURIComponent(own)}`);
  let last;
  for (let i = 0; i < 20_000; i++) made.registerAlsForScopeExit((last = new AsyncLocalStorage()));
  return last.run("a request", () => made.runOutsideRequestScopes(() => last.getStore() ?? "outside"));
};

test("the dev server doesn't wear out after days of edits", async () => {
  await assert.rejects(afterDays(file), /Maximum call stack/, "if this no longer fails, vinext has fixed it and scripts/dev-registry.ts can go");
  assert.equal(await afterDays(keepListShort(file)), "outside");
});
