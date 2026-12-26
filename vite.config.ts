import { fileURLToPath } from "node:url";
import { cloudflare } from "@cloudflare/vite-plugin";
import { nitro } from "nitro/vite";
import vinext from "vinext";
import { defineConfig } from "vite";
import { devRegistry } from "./scripts/dev-registry.ts";

const file = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** Not part of the site. Without this, a build or a test run reloads the open site again and again, until it stops working and has to be started again. */
const server = { watch: { ignored: ["**/.output/**", "**/dist/**", "**/.vercel/**", "**/tests/**", "**/docs/**", "**/vite.check.config.ts", "**/*.tsbuildinfo"] } };

// Vercel sets VERCEL. Everywhere else, including `npm run dev`, the site runs on Cloudflare's tools.
export default defineConfig(
  process.env.VERCEL
    ? { plugins: [vinext(), nitro()], resolve: { alias: { "cloudflare:workers": file("./lib/server/vercel.ts") } } }
    : { server, plugins: [devRegistry(), vinext(), cloudflare({ viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] } })] },
);
