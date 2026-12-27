import { existsSync, statSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
const SRC = new URL("../../src/", import.meta.url);
const TRY = ["", ".ts", ".tsx", "/index.ts", "/index.tsx"];
/** The site config alias, and Next's entry points, which its package only lists with ".js". */
const SITE = new URL("../../site.config.ts", import.meta.url).href;
const NEXT = new Set(["navigation", "link", "image", "dynamic", "headers", "server", "script"].map((n) => `next/${n}`));
export async function resolve(spec, ctx, next) {
  if (spec === "@site") return next(SITE, ctx);
  if (NEXT.has(spec)) return next(`${spec}.js`, ctx);
  let base = null;
  if (spec.startsWith("@/")) base = new URL(spec.slice(2), SRC);
  else if ((spec.startsWith("./") || spec.startsWith("../")) && ctx.parentURL?.startsWith("file:")) base = new URL(spec, ctx.parentURL);
  if (base) {
    const p = fileURLToPath(base);
    for (const t of TRY) { const f = p + t; if (existsSync(f) && statSync(f).isFile()) return next(pathToFileURL(f).href, ctx); }
  }
  return next(spec, ctx);
}

/* Type-only names imported without `type` (the app's style, fine for Next) break Node's own stripping, so the app's
   .ts/.tsx go through TypeScript's transpileModule, which drops them. */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
let ts = null;
export async function load(url, ctx, next) {
  // Match the app bundler for source JSON imports in Node-based creature tests.
  if (url.startsWith("file:") && /\/src\/.*\.json$/.test(url)) {
    return next(url, { ...ctx, importAttributes: { ...ctx.importAttributes, type: "json" } });
  }
  if (url.startsWith("file:") && /\/src\/.*\.tsx?$/.test(url)) {
    ts ??= createRequire(import.meta.url)("typescript");
    const text = readFileSync(fileURLToPath(url), "utf8");
    const out = ts.transpileModule(text, { fileName: fileURLToPath(url), compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, verbatimModuleSyntax: false, isolatedModules: true } });
    return { format: "module", source: out.outputText, shortCircuit: true };
  }
  return next(url, ctx);
}
