import { fileURLToPath } from "node:url";
import { cloudflare } from "@cloudflare/vite-plugin";
import { nitro } from "nitro/vite";
import vinext from "vinext";
import { defineConfig } from "vite";

const file = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Vercel sets VERCEL. Everywhere else, including `npm run dev`, the site runs on Cloudflare's tools.
export default defineConfig(
  process.env.VERCEL
    ? { plugins: [vinext(), nitro()], resolve: { alias: { "cloudflare:workers": file("./lib/server/vercel.ts") } } }
    : { plugins: [vinext(), cloudflare({ viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] } })] },
);
