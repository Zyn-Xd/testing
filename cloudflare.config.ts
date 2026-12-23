import { bindings, defineConfig, defineWorker } from "cf/config";

// This ID works on your own computer. Before going online, swap it for the ID that
// `npx cf d1 create` gives you.
const DATABASE_ID = "00000000-0000-4000-8000-000000000001";

export default defineConfig({
  worker: defineWorker({
    name: "model-site",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-22",
    compatibilityFlags: ["nodejs_compat"],
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/img/*", "!/fonts/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      DB: bindings.d1({ name: "model-site", id: DATABASE_ID }),
      ADMIN_PASSWORD: bindings.secret(),
    },
  }),
});
