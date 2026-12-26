import type { Plugin } from "vite";

const NEWEST = 20;
const before = "function registerAlsForScopeExit(als) {\n\t_registry.add(als);";
const after = `function registerAlsForScopeExit(als) {
	const late = _g[Symbol.for("dev.late.registry")] ??= [];
	late.push(als);
	while (late.length > ${NEWEST}) _registry.delete(late.shift());
	_registry.add(als);`;

/** vinext adds to a list each time code reloads and never clears it. After a few days of edits, `npm run dev` failed on every page with "Maximum call stack size exceeded". This keeps the newest few. If vinext changes that line, this does nothing. */
export const keepListShort = (code: string) => code.replace(before, after);
export const devRegistry = (): Plugin => ({ name: "dev-registry", apply: "serve", enforce: "pre", transform: (code, id) => (id.includes("/shims/internal/als-registry.js") ? { code: keepListShort(code), map: null } : undefined) });
