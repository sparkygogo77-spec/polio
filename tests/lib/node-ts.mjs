/**
 * 🦑 CREATURESIM: lets Node import the Builder's creature files as they are: "@/x" → src/x, "./x" with no extension
 * → "./x.ts" (the bundler's way), and full TypeScript (parameter properties, enums) through typescript's own
 * transpiler. Import this first; then `import(".../guest.ts")` works with no page.
 */
import { registerHooks, createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = new URL("../../", import.meta.url);
const SRC = new URL("src/", ROOT).href;
const ts = createRequire(new URL("package.json", ROOT))("typescript");
registerHooks({
  resolve(spec, ctx, next) {
    if (spec.startsWith("@/")) spec = SRC + spec.slice(2);
    else if (spec === "@site") spec = new URL("site.config.ts", ROOT).href;
    else if (/^next\/[\w-]+$/.test(spec)) spec += ".js";
    try { return next(spec, ctx); } catch (e) {
      if ((spec.startsWith(".") || spec.startsWith("file:")) && !/\.[a-z]+$/i.test(spec)) {
        for (const end of [".ts", ".tsx", "/index.ts", "/index.tsx"]) { try { return next(spec + end, ctx); } catch {} }
      }
      throw e;
    }
  },
  load(url, ctx, next) {
    if (!/^file:.*\/(?:src\/.*\.tsx?|site\.config\.ts)$/.test(url)) return next(url, ctx);
    const text = readFileSync(fileURLToPath(url), "utf8");
    const out = ts.transpileModule(text, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, verbatimModuleSyntax: false, isolatedModules: true }, fileName: fileURLToPath(url) });
    return { format: "module", source: out.outputText, shortCircuit: true };
  },
});
