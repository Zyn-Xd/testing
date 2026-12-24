// Runs the platform tests that need no running site, in a few seconds. Finds them by what they import, so a new one is picked up by itself.
import { spawn } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const folder = new URL("./platform/", import.meta.url);
const text = (name) => readFileSync(new URL(name, folder), "utf8");
/** Whether a file, or a helper it uses, talks to the site. */
const needsSite = (name) => /\bfetch\(/.test(text(name)) || [...text(name).matchAll(/(?:from|import) "\.\/([\w-]+\.mjs)"/g)].some(([, other]) => needsSite(other));

const files = readdirSync(folder).filter((name) => name.endsWith(".test.mjs") && !needsSite(name)).map((name) => fileURLToPath(new URL(name, folder)));
if (!files.length) throw new Error("No quick tests were found.");
spawn(process.execPath, ["--test", ...files], { stdio: "inherit" }).on("exit", (code) => process.exit(code ?? 1));
