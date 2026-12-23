// Lets a test load the site's own .ts files that need its database, with `globalThis.testEnv` standing in for it. Import this first, then use `await import(...)`.
import { existsSync } from "node:fs";
import { registerHooks } from "node:module";

registerHooks({
  resolve(name, context, next) {
    if (name === "cloudflare:workers") return { url: "data:text/javascript,export const env = globalThis.testEnv", shortCircuit: true };
    if (name.startsWith(".") && !/\.\w+$/.test(name)) {
      const file = new URL(`${name}.ts`, context.parentURL);
      if (existsSync(file)) return next(file.href, context);
    }
    return next(name, context);
  },
});
